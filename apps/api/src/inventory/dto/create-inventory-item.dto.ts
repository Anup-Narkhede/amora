import { IsString, IsNotEmpty, IsEnum, IsNumber, IsOptional, Min, IsDateString } from 'class-validator';
import { MedicineType } from '@prisma/client';

export class CreateInventoryItemDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEnum(MedicineType)
  @IsOptional()
  category?: MedicineType;

  @IsString()
  @IsOptional()
  batchNumber?: string;

  @IsNumber()
  @Min(0)
  stockQuantity: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  reorderLevel?: number;

  @IsNumber()
  @Min(0)
  unitPrice: number;

  @IsString()
  @IsOptional()
  unitOfMeasure?: string;

  @IsDateString()
  @IsOptional()
  expiryDate?: string;
}