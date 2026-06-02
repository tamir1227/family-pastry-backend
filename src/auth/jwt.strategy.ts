// src/auth/jwt.strategy.ts
// Passport JWT Strategy — Authorization: Bearer <token> header-г уншина

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuthPayload } from './auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_ACCESS_SECRET') ?? 'fallback',
    });
  }

  async validate(payload: AuthPayload) {
    // Token хүчинтэй ч хэрэглэгч устгагдсан/хаагдсан байж болно
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, isActive: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Хэрэглэгч олдсонгүй эсвэл эрх хаагдсан');
    }

    // req.user болж хадгалагдана
    return { id: user.id, email: user.email, role: user.role };
  }
}