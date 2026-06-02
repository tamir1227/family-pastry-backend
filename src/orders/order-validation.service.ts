// src/orders/order-validation.service.ts

import {
  Injectable,
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrderItemDto } from './dto/order.dto';

const DEFAULT_CUTOFF_HOUR = 18;
const DEFAULT_CUTOFF_MINUTE = 0;
const UB_TIMEZONE = 'Asia/Ulaanbaatar';

@Injectable()
export class OrderValidationService {
  constructor(private readonly prisma: PrismaService) {}

  async validateOrder(
    deliveryDate: Date,
    items: OrderItemDto[],
  ): Promise<void> {
    this.validateCutoffTime(deliveryDate);
    await this.validateDailyCapacities(deliveryDate, items);
  }

  private validateCutoffTime(deliveryDate: Date): void {
    const nowUB = new Date(
      new Date().toLocaleString('en-US', { timeZone: UB_TIMEZONE }),
    );

    const deliveryDay = new Date(
      deliveryDate.toLocaleString('en-US', { timeZone: UB_TIMEZONE }),
    );
    deliveryDay.setHours(0, 0, 0, 0);

    const todayStart = new Date(nowUB);
    todayStart.setHours(0, 0, 0, 0);

    const tomorrowStart = new Date(todayStart);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);

    if (deliveryDay < todayStart) {
      throw new BadRequestException('Өнгөрсөн огноог сонгох боломжгүй.');
    }

    if (deliveryDay.getTime() === todayStart.getTime()) {
      throw new BadRequestException(
        'Өнөөдрийн хүргэлтийн захиалга авах боломжгүй.',
      );
    }

    if (deliveryDay.getTime() === tomorrowStart.getTime()) {
      const cutoff = new Date(todayStart);
      cutoff.setHours(DEFAULT_CUTOFF_HOUR, DEFAULT_CUTOFF_MINUTE, 0, 0);

      if (nowUB >= cutoff) {
        const h = String(DEFAULT_CUTOFF_HOUR).padStart(2, '0');
        const m = String(DEFAULT_CUTOFF_MINUTE).padStart(2, '0');
        throw new BadRequestException(
          `Маргаашийн захиалгыг өнөөдөр ${h}:${m}-аас өмнө өгсөн байх ёстой.`,
        );
      }
    }
  }

  private async validateDailyCapacities(
    deliveryDate: Date,
    items: OrderItemDto[],
  ): Promise<void> {
    const productIds = items.map((i) => i.productId);

    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, dailyCapacity: { not: null } },
    });

    if (products.length === 0) return;

    const dateOnly = new Date(deliveryDate);
    dateOnly.setHours(0, 0, 0, 0);

    const logs = await this.prisma.dailyCapacityLog.findMany({
      where: {
        productId: { in: products.map((p) => p.id) },
        date: dateOnly,
      },
    });

    const logMap = new Map(logs.map((l) => [l.productId, l.reserved]));
    const errors: string[] = [];

    for (const product of products) {
      const requested =
        items.find((i) => i.productId === product.id)?.quantity ?? 0;
      const reserved = logMap.get(product.id) ?? 0;
      const remaining = product.dailyCapacity! - reserved;

      if (requested > remaining) {
        errors.push(
          `"${product.name}": ${remaining} ширхэг үлдсэн. Та ${requested} захиалах гэж байна.`,
        );
      }
    }

    if (errors.length > 0) {
      throw new UnprocessableEntityException({
        message: 'Өдрийн лимит хүрэлцэхгүй байна',
        details: errors,
      });
    }
  }
}
