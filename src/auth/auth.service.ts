// src/auth/auth.service.ts

import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto, LoginDto } from './dto/auth.dto';
import { UserRole } from '.prisma/client';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthPayload {
  sub: string; // userId
  email: string;
  role: UserRole;
}

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  // ─── БҮРТГЭЛ ───────────────────────────────────────────────────────────────

  async register(dto: RegisterDto): Promise<TokenPair> {
    // Имэйл давхцал шалгана
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.email }, { phone: dto.phone }],
      },
    });

    if (existing) {
      if (existing.email === dto.email) {
        throw new ConflictException('Энэ имэйл аль хэдийн бүртгэлтэй байна');
      }
      throw new ConflictException(
        'Энэ утасны дугаар аль хэдийн бүртгэлтэй байна',
      );
    }

    // B2B бол businessName шаардлагатай
    const role = dto.role === 'B2B' ? UserRole.B2B : UserRole.B2C;
    if (role === UserRole.B2B && !dto.businessName) {
      throw new BadRequestException('B2B бүртгэлд дэлгүүрийн нэр шаардлагатай');
    }

    // Нууц үг хаш хийнэ
    const passwordHash = await bcrypt.hash(dto.password, 12);

    // Transaction-д хэрэглэгч + B2B профайл үүсгэнэ
    const user = await this.prisma.$transaction(
      async (tx: {
        user: {
          create: (arg0: {
            data: {
              email: string;
              phone: string;
              passwordHash: string;
              firstName: string;
              lastName: string;
              role: any;
            };
          }) => any;
        };
        b2BProfile: {
          create: (arg0: {
            data: {
              userId: any;
              businessName: string;
              address: string;
              contactPerson: string;
              contactPhone: string;
              registrationNo: string | undefined;
            };
          }) => any;
        };
      }) => {
        const newUser = await tx.user.create({
          data: {
            email: dto.email,
            phone: dto.phone,
            passwordHash,
            firstName: dto.firstName,
            lastName: dto.lastName,
            role,
          },
        });

        if (role === UserRole.B2B) {
          await tx.b2BProfile.create({
            data: {
              userId: newUser.id,
              businessName: dto.businessName!,
              address: dto.businessAddress ?? '',
              contactPerson: `${dto.firstName} ${dto.lastName}`,
              contactPhone: dto.phone,
              registrationNo: dto.registrationNo,
            },
          });
        }

        return newUser;
      },
    );

    return this.generateTokens(user.id, user.email, user.role);
  }

  // ─── НЭВТРЭХ ───────────────────────────────────────────────────────────────

  async login(dto: LoginDto): Promise<TokenPair> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !user.isActive) {
      // Аль алдаа ч ижил мессеж — хэрэглэгч мэдэж авахгүй
      throw new UnauthorizedException('Имэйл эсвэл нууц үг буруу байна');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Имэйл эсвэл нууц үг буруу байна');
    }

    return this.generateTokens(user.id, user.email, user.role);
  }

  // ─── TOKEN СУНГАХ ──────────────────────────────────────────────────────────

  async refreshTokens(refreshToken: string): Promise<TokenPair> {
    // DB-д хадгалагдсан session-г шалгана
    const session = await this.prisma.session.findUnique({
      where: { refreshToken },
      include: { user: true },
    });

    if (!session) {
      throw new UnauthorizedException('Refresh token хүчингүй байна');
    }

    if (session.expiresAt < new Date()) {
      // Хугацаа дууссан session-г устгана
      await this.prisma.session.delete({ where: { id: session.id } });
      throw new UnauthorizedException(
        'Refresh token хугацаа дууссан. Дахин нэвтэрнэ үү',
      );
    }

    if (!session.user.isActive) {
      throw new UnauthorizedException('Хэрэглэгчийн эрх хаагдсан байна');
    }

    // Хуучин session устгаж шинийг үүсгэнэ (rotation)
    await this.prisma.session.delete({ where: { id: session.id } });

    return this.generateTokens(
      session.user.id,
      session.user.email,
      session.user.role,
    );
  }

  // ─── ГАРАХ ─────────────────────────────────────────────────────────────────

  async logout(refreshToken: string): Promise<void> {
    // Session байхгүй бол алдаа шидэхгүй — idempotent
    await this.prisma.session.deleteMany({ where: { refreshToken } });
  }

  // ─── ХЭРЭГЛЭГЧИЙН МЭДЭЭЛЭЛ (Guard-ын дараа ашиглана) ────────────────────

  async getMe(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        role: true,
        createdAt: true,
        b2bProfile: {
          select: {
            businessName: true,
            creditLimit: true,
            creditAvailable: true,
            moqAmount: true,
            route: {
              select: {
                name: true,
                deliveryTime: true,
              },
            },
          },
        },
      },
    });

    return user;
  }

  // ─── PRIVATE HELPERS ───────────────────────────────────────────────────────

  private async generateTokens(
    userId: string,
    email: string,
    role: UserRole,
  ): Promise<TokenPair> {
    const payload: AuthPayload = { sub: userId, email, role };

    // Access token: 15 минут
    const accessToken = this.jwtService.sign(payload, {
      secret: this.config.get<string>('JWT_ACCESS_SECRET'),
      expiresIn: '15m',
    });

    // Refresh token: 7 хоног
    const refreshToken = uuidv4(); // Randomized, JWT биш — revoke хийхэд хялбар

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prisma.session.create({
      data: {
        userId,
        refreshToken,
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }
}
