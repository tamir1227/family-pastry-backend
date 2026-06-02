// src/categories/categories.controller.ts

import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, UseGuards, ParseUUIDPipe,
} from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';
import { UserRole } from '.prisma/client';

// ─── НИЙТИЙН ─────────────────────────────────────────────────────────────────

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  /** GET /categories — бүх идэвхтэй ангиллууд */
  @Get()
  async findAll() {
    return this.categoriesService.findAll();
  }

  /** GET /categories/:id — ангилал + бүтээгдэхүүнүүд */
  @Get(':id')
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.findOne(id);
  }
}

// ─── ADMIN ────────────────────────────────────────────────────────────────────

@Controller('admin/categories')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminCategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  /** GET /admin/categories */
  @Get()
  async findAll() {
    return this.categoriesService.findAllAdmin();
  }

  /**
   * POST /admin/categories
   * Body: { "name": "Талх", "slug": "talh", "imageEmoji": "🍞", "sortOrder": 1 }
   */
  @Post()
  async create(@Body() dto: CreateCategoryDto) {
    return this.categoriesService.create(dto);
  }

  /** PATCH /admin/categories/:id */
  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.categoriesService.update(id, dto);
  }

  /** DELETE /admin/categories/:id */
  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.categoriesService.remove(id);
  }
}