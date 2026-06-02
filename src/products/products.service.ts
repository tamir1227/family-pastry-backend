// src/products/products.service.ts

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto';
import { UserRole } from '.prisma/client';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllForUser(userId: string, userRole: UserRole, categoryId?: string) {
    const where = {
      isActive: true,
      ...(categoryId ? { categoryId } : {}),
    };

    const products = await this.prisma.product.findMany({
      where,
      include: { category: { select: { name: true, imageEmoji: true } } },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });

    if (userRole !== UserRole.B2B) {
      return products.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        imageUrl: p.imageUrl,
        categoryId: p.categoryId,
        category: p.category,
        price: Number(p.retailPrice),
        priceType: 'retail' as const,
        unit: p.unit,
        dailyCapacity: p.dailyCapacity,
      }));
    }

    const b2bProfile = await this.prisma.b2BProfile.findUnique({
      where: { userId },
      include: { customPrices: true },
    });

    return products.map((p) => {
      const custom = b2bProfile?.customPrices.find((cp) => cp.productId === p.id);
      const now = new Date();
      const isValid =
        custom !== null &&
        custom !== undefined &&
        (!custom.validFrom || custom.validFrom <= now) &&
        (!custom.validTo || custom.validTo >= now);

      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        description: p.description,
        imageUrl: p.imageUrl,
        categoryId: p.categoryId,
        category: p.category,
        price: isValid ? Number(custom!.price) : Number(p.wholesalePrice),
        retailPrice: Number(p.retailPrice),
        priceType: isValid ? ('custom' as const) : ('wholesale' as const),
        unit: p.unit,
        dailyCapacity: p.dailyCapacity,
      };
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!product) throw new NotFoundException('Бүтээгдэхүүн олдсонгүй');
    return product;
  }

  async getAvailability(productId: string, date: Date) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { dailyCapacity: true, name: true },
    });
    if (!product) throw new NotFoundException('Бүтээгдэхүүн олдсонгүй');
    if (!product.dailyCapacity) return { available: null, message: 'Лимитгүй' };

    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);

    const log = await this.prisma.dailyCapacityLog.findUnique({
      where: { productId_date: { productId, date: dateOnly } },
    });

    const reserved = log?.reserved ?? 0;
    return {
      productId,
      date: dateOnly.toISOString().split('T')[0],
      totalCapacity: product.dailyCapacity,
      reserved,
      available: Math.max(0, product.dailyCapacity - reserved),
    };
  }

  async create(dto: CreateProductDto) {
    return this.prisma.product.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        categoryId: dto.categoryId,
        description: dto.description,
        imageUrl: dto.imageUrl,
        retailPrice: dto.retailPrice,
        wholesalePrice: dto.wholesalePrice,
        dailyCapacity: dto.dailyCapacity,
        cutoffHour: dto.cutoffHour,
        cutoffMinute: dto.cutoffMinute,
        unit: dto.unit ?? 'ширхэг',
      },
      include: { category: true },
    });
  }

  async update(id: string, dto: UpdateProductDto) {
    await this.findOne(id);
    return this.prisma.product.update({
      where: { id },
      data: dto,
      include: { category: true },
    });
  }

  async deactivate(id: string) {
    await this.findOne(id);
    return this.prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
  }

  async findAllAdmin() {
    return this.prisma.product.findMany({
      include: { category: { select: { name: true, imageEmoji: true } } },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
  }
}