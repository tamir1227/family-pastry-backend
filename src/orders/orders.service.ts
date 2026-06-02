// src/orders/orders.service.ts

import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderValidationService } from './order-validation.service';
import { CreateOrderDto } from './dto/order.dto';
import { UserRole, OrderType, OrderStatus } from '.prisma/client';

interface PricedItem {
  productId: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly validation: OrderValidationService,
  ) {}

  async createOrder(userId: string, userRole: UserRole, dto: CreateOrderDto) {
    const isB2B = userRole === UserRole.B2B;
    const deliveryDate = new Date(dto.deliveryDate);

    await this.validation.validateOrder(deliveryDate, dto.items);

    if (!isB2B && !dto.deliveryAddress) {
      throw new BadRequestException('Хүргэлтийн хаяг оруулна уу.');
    }

    const b2bProfile = isB2B
      ? await this.prisma.b2BProfile.findUnique({ where: { userId } })
      : null;

    const pricedItems: PricedItem[] = await Promise.all(
      dto.items.map(async (item): Promise<PricedItem> => {
        const product = await this.prisma.product.findUnique({
          where: { id: item.productId },
        });

        if (!product) {
          throw new NotFoundException(
            `Бүтээгдэхүүн олдсонгүй: ${item.productId}`,
          );
        }
        if (!product.isActive) {
          throw new BadRequestException(`"${product.name}" идэвхгүй байна`);
        }

        let unitPrice = Number(product.retailPrice);

        if (isB2B && b2bProfile) {
          const custom = await this.prisma.customPrice.findUnique({
            where: {
              b2bProfileId_productId: {
                b2bProfileId: b2bProfile.id,
                productId: item.productId,
              },
            },
          });

          const now = new Date();
          const isValid =
            custom !== null &&
            (custom.validFrom === null || custom.validFrom <= now) &&
            (custom.validTo === null || custom.validTo >= now);

          unitPrice =
            isValid && custom
              ? Number(custom.price)
              : Number(product.wholesalePrice);
        }

        return {
          productId: item.productId,
          quantity: item.quantity,
          unitPrice,
          totalPrice: unitPrice * item.quantity,
        };
      }),
    );

    const subtotal = pricedItems.reduce((sum, i) => sum + i.totalPrice, 0);

    if (isB2B && b2bProfile) {
      const moq = Number(b2bProfile.moqAmount);
      if (moq > 0 && subtotal < moq) {
        throw new BadRequestException(
          `Захиалгын доод хэмжээ ${moq.toLocaleString()}₮. Одоогийн дүн: ${subtotal.toLocaleString()}₮`,
        );
      }

      const available = Number(b2bProfile.creditAvailable);
      if (available < subtotal) {
        throw new ForbiddenException(
          `Credit хүрэлцэхгүй. Боломжит: ${available.toLocaleString()}₮`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const newOrder = await tx.order.create({
        data: {
          userId,
          orderType: isB2B ? OrderType.B2B : OrderType.B2C,
          deliveryDate,
          deliveryAddress: dto.deliveryAddress ?? null,
          routeId: b2bProfile?.routeId ?? null,
          subtotal,
          totalAmount: subtotal,
          notes: dto.notes ?? null,
          items: {
            create: pricedItems.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              totalPrice: item.totalPrice,
            })),
          },
        },
        include: { items: true },
      });

      for (const item of dto.items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
          select: { dailyCapacity: true },
        });

        if (product?.dailyCapacity != null) {
          const dateOnly = new Date(deliveryDate);
          dateOnly.setHours(0, 0, 0, 0);

          await tx.dailyCapacityLog.upsert({
            where: {
              productId_date: {
                productId: item.productId,
                date: dateOnly,
              },
            },
            create: {
              productId: item.productId,
              date: dateOnly,
              reserved: item.quantity,
            },
            update: { reserved: { increment: item.quantity } },
          });
        }
      }

      if (isB2B && b2bProfile) {
        await tx.b2BProfile.update({
          where: { id: b2bProfile.id },
          data: {
            creditUsed: { increment: subtotal },
            creditAvailable: { decrement: subtotal },
          },
        });

        await tx.creditTransaction.create({
          data: {
            b2bProfileId: b2bProfile.id,
            amount: -subtotal,
            type: 'ORDER',
            description: `Захиалга #${newOrder.orderNumber}`,
            orderId: newOrder.id,
          },
        });
      }

      return newOrder;
    });
  }

  async getMyOrders(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      include: {
        items: {
          include: {
            product: { select: { name: true, unit: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOrder(orderId: string, userId: string, userRole: UserRole) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            product: { select: { name: true, unit: true, imageUrl: true } },
          },
        },
      },
    });

    if (!order) throw new NotFoundException('Захиалга олдсонгүй');

    if (order.userId !== userId && userRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Энэ захиалгыг харах эрх байхгүй');
    }

    return order;
  }

  async updateStatus(orderId: string, status: OrderStatus) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) throw new NotFoundException('Захиалга олдсонгүй');

    return this.prisma.order.update({
      where: { id: orderId },
      data: { status },
    });
  }

  async getProductionReport(date: Date) {
    const dateStart = new Date(date);
    dateStart.setHours(0, 0, 0, 0);

    const dateEnd = new Date(date);
    dateEnd.setHours(23, 59, 59, 999);

    type ReportRow = {
      productId: string;
      productName: string;
      category: string;
      unit: string;
      orderType: string;
      totalQty: number;
    };

    const rows = await this.prisma.$queryRaw<ReportRow[]>`
      SELECT
        p.id            AS "productId",
        p.name          AS "productName",
        p.category,
        p.unit,
        o."orderType",
        SUM(oi.quantity)::int AS "totalQty"
      FROM order_items oi
      JOIN orders o   ON o.id  = oi."orderId"
      JOIN products p ON p.id  = oi."productId"
      WHERE
        o."deliveryDate" >= ${dateStart}
        AND o."deliveryDate" <= ${dateEnd}
        AND o.status IN ('CONFIRMED', 'IN_PRODUCTION', 'READY', 'OUT_FOR_DELIVERY')
      GROUP BY p.id, p.name, p.category, p.unit, o."orderType"
      ORDER BY p.category, p.name
    `;

    type ReportItem = {
      productId: string;
      productName: string;
      category: string;
      unit: string;
      totalQuantity: number;
      b2cQuantity: number;
      b2bQuantity: number;
    };

    const map = new Map<string, ReportItem>();

    for (const row of rows) {
      if (!map.has(row.productId)) {
        map.set(row.productId, {
          productId: row.productId,
          productName: row.productName,
          category: row.category,
          unit: row.unit,
          totalQuantity: 0,
          b2cQuantity: 0,
          b2bQuantity: 0,
        });
      }

      const item = map.get(row.productId)!;
      item.totalQuantity += row.totalQty;

      if (row.orderType === 'B2C') {
        item.b2cQuantity += row.totalQty;
      } else {
        item.b2bQuantity += row.totalQty;
      }
    }

    const items = Array.from(map.values());

    return {
      date: dateStart.toISOString().split('T')[0],
      generatedAt: new Date().toISOString(),
      items,
      totalProducts: items.length,
    };
  }
}
