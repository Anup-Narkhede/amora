import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { SessionStatus } from '@prisma/client';

export class UpdateSessionDto {
  @IsEnum(SessionStatus)
  @IsNotEmpty()
  status: SessionStatus;

  @IsString()
  @IsOptional()
  therapistName?: string;

  @IsString()
  @IsOptional()
  remarks?: string;
}