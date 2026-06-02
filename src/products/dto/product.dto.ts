// src/products/dto/product.dto.ts

import {
  IsString, IsNumber, IsOptional, IsBoolean,
  IsInt, Min, IsNotEmpty, IsUUID,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProductDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  slug!: string;

  @IsUUID()
  categoryId!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsNumber()
  @Min(0)
  @Type(() => Number)
  retailPrice!: number;

  @IsNumber()
  @Min(0)
  @Type(() => Number)
  wholesalePrice!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  dailyCapacity?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  cutoffHour?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  cutoffMinute?: number;

  @IsOptional()
  @IsString()
  unit?: string;
}

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  retailPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  wholesalePrice?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  dailyCapacity?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}