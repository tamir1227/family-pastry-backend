// src/orders/orders.module.ts

import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { OrderValidationService } from './order-validation.service';
import { OrdersController, AdminOrdersController } from './orders.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService, OrderValidationService],
  exports: [OrdersService],
})
export class OrdersModule {}
