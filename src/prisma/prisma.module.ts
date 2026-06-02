// src/prisma/prisma.module.ts

import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global() // Бүх module-д inject хийх боломжтой болно — дахин import хийх шаардлагагүй
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
