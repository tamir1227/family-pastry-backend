// src/upload/upload.module.ts

import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';

@Module({
  controllers: [UploadController],
})
// eslint-disable-next-line prettier/prettier
export class UploadModule {}