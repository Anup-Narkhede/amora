import { IsString, IsNotEmpty, IsEnum, IsInt, IsDateString, IsOptional, Min } from 'class-validator';
import { PanchakarmaType } from '@prisma/client';

export class CreatePanchakarmaPlanDto {
  @IsString()
  @IsNotEmpty()
  patientId: string;

  @IsString()
  @IsNotEmpty()
  doctorId: string;

  @IsString()
  @IsOptional()
  prescriptionId?: string;

  @IsEnum(PanchakarmaType)
  procedureType: PanchakarmaType;

  @IsInt()
  @Min(1)
  totalDays: number;

  @IsDateString()
  @IsNotEmpty()
  startDate: string;

  @IsString()
  @IsOptional()
  notes?: string;
}