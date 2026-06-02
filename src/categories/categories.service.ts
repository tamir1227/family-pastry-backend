// src/categories/categories.service.ts

import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  // Бүх идэвхтэй ангиллуудыг авна (хэрэглэгчийн тал)
  async findAll() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { products: { where: { isActive: true } } } },
      },
    });
  }

  // Admin: бүгдийг авна
  async findAllAdmin() {
    return this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  async findOne(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: {
        products: { where: { isActive: true }, orderBy: { name: 'asc' } },
      },
    });
    if (!category) throw new NotFoundException('Ангилал олдсонгүй');
    return category;
  }

  async create(dto: CreateCategoryDto) {
    const existing = await this.prisma.category.findUnique({
      where: { slug: dto.slug },
    });
    if (existing) throw new ConflictException('Энэ slug аль хэдийн байна');

    return this.prisma.category.create({ data: dto });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.findOne(id);
    return this.prisma.category.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!category) throw new NotFoundException('Ангилал олдсонгүй');
    if (category._count.products > 0) {
      throw new ConflictException(
        `Энэ ангилалд ${category._count.products} бүтээгдэхүүн байна. Эхлээд бүтээгдэхүүнийг шилжүүлнэ үү.`,
      );
    }
    return this.prisma.category.delete({ where: { id } });
  }
}