// src/orders/orders.controller.ts

import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request as ExpressRequest } from 'express';
import { OrdersService } from './orders.service';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/order.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard, Roles } from '../auth/guards/roles.guard';
import { UserRole, OrderStatus } from '.prisma/client';

interface AuthenticatedRequest extends ExpressRequest {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /**
   * POST /orders
   * Захиалга үүсгэх
   */
  @Post()
  async createOrder(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateOrderDto,
  ) {
    return this.ordersService.createOrder(req.user.id, req.user.role, dto);
  }

  /**
   * GET /orders
   * Өөрийн захиалгуудыг харах
   */
  @Get()
  async getMyOrders(@Request() req: AuthenticatedRequest) {
    return this.ordersService.getMyOrders(req.user.id);
  }

  /**
   * GET /orders/:id
   */
  @Get(':id')
  async getOrder(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.ordersService.getOrder(id, req.user.id, req.user.role);
  }
}

@Controller('admin/orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /**
   * PATCH /admin/orders/:id/status
   * Захиалгын статус өөрчлөх
   * Body: { "status": "CONFIRMED" }
   */
  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.ordersService.updateStatus(id, dto.status as OrderStatus);
  }

  /**
   * GET /admin/orders/production-report?date=2026-05-30
   * Үйлдвэрлэлийн тайлан
   */
  @Get('production-report')
  async getProductionReport(@Query('date') dateStr: string) {
    const date = dateStr ? new Date(dateStr) : new Date();
    return this.ordersService.getProductionReport(date);
  }
}
