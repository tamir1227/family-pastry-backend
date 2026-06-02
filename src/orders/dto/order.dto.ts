// src/orders/dto/order.dto.ts

import {
  IsString,
  IsArray,
  IsInt,
  IsOptional,
  IsDateString,
  Min,
  ValidateNested,
  IsNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';

export class OrderItemDto {
  @IsString()
  @IsNotEmpty()
  productId!: string;

  @IsInt()
  @Min(1, { message: 'Тоо хэмжээ 1-ээс их байх ёстой' })
  quantity!: number;
}

export class CreateOrderDto {
  @IsDateString({}, { message: 'Огноо буруу байна. Жишээ: 2026-05-30' })
  deliveryDate!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items!: OrderItemDto[];

  @IsOptional()
  @IsString()
  deliveryAddress?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateOrderStatusDto {
  @IsString()
  @IsNotEmpty()
  status!: string;
}
