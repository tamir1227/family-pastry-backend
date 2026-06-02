// src/auth/auth.controller.ts

import {
  Controller,
  Post,
  Get,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto, RefreshTokenDto } from './dto/auth.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  /**
   * POST /auth/register
   * Шинэ хэрэглэгч бүртгүүлнэ (B2C болон B2B)
   *
   * Body (B2C):
   * {
   *   "email": "user@example.com",
   *   "phone": "99001122",
   *   "password": "secret123",
   *   "firstName": "Болд",
   *   "lastName": "Баатар"
   * }
   *
   * Body (B2B):
   * {
   *   ...дээрхтэй адил...,
   *   "role": "B2B",
   *   "businessName": "Номин Дэлгүүр",
   *   "businessAddress": "Хан-Уул дүүрэг...",
   *   "registrationNo": "1234567"
   * }
   *
   * Response: { accessToken, refreshToken }
   */
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  /**
   * POST /auth/login
   *
   * Body: { "email": "...", "password": "..." }
   * Response: { accessToken, refreshToken }
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  /**
   * POST /auth/refresh
   * Access token дуусахад refresh token-ээр шинэчилнэ
   *
   * Body: { "refreshToken": "uuid-string" }
   * Response: { accessToken, refreshToken } (шинэ хос)
   */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto.refreshToken);
  }

  /**
   * POST /auth/logout
   * Refresh token-г устгана (session дуусгана)
   *
   * Body: { "refreshToken": "uuid-string" }
   */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Body() dto: RefreshTokenDto) {
    await this.authService.logout(dto.refreshToken);
  }

  /**
   * GET /auth/me
   * Нэвтэрсэн хэрэглэгчийн мэдээлэл
   * Header: Authorization: Bearer <accessToken>
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@Request() req) {
    return this.authService.getMe(req.user.id);
  }
}