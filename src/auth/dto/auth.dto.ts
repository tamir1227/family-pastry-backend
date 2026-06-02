// src/auth/dto/auth.dto.ts

import {
  IsEmail,
  IsString,
  MinLength,
  IsEnum,
  IsOptional,
  IsNotEmpty,
} from 'class-validator';

// ─── БҮРТГЭЛ ─────────────────────────────────────────────────────────────────

export class RegisterDto {
  @IsEmail({}, { message: 'Имэйл хаяг буруу байна' })
  email!: string;

  @IsString()
  @IsNotEmpty({ message: 'Утасны дугаар оруулна уу' })
  phone!: string;

  @IsString()
  @MinLength(8, { message: 'Нууц үг доод тал нь 8 тэмдэгт байх ёстой' })
  password!: string;

  @IsString()
  @IsNotEmpty({ message: 'Нэр оруулна уу' })
  firstName!: string;

  @IsString()
  @IsNotEmpty({ message: 'Овог оруулна уу' })
  lastName!: string;

  @IsOptional()
  @IsEnum(['B2C', 'B2B'], { message: 'Хэрэглэгчийн төрөл B2C эсвэл B2B байна' })
  role?: 'B2C' | 'B2B';

  @IsOptional()
  @IsString()
  businessName?: string;

  @IsOptional()
  @IsString()
  businessAddress?: string;

  @IsOptional()
  @IsString()
  registrationNo?: string;
}

// ─── НЭВТРЭХ ─────────────────────────────────────────────────────────────────

export class LoginDto {
  @IsEmail({}, { message: 'Имэйл хаяг буруу байна' })
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}

// ─── TOKEN СУНГАХ ─────────────────────────────────────────────────────────────

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}
