import { IsString, IsNotEmpty, IsEmail, IsOptional, IsEnum } from 'class-validator';

export enum Department {
  AYURVEDA = 'AYURVEDA',
  PANCHAKARMA = 'PANCHAKARMA',
  GENERAL_MEDICINE = 'GENERAL_MEDICINE',
}

export class CreateDoctorDto {
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsString()
  @IsNotEmpty()
  lastName: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  phone: string;

  @IsString()
  @IsNotEmpty()
  registrationNumber: string;

  @IsString()
  @IsNotEmpty()
  specialization: string;

  @IsEnum(Department)
  @IsOptional()
  department?: Department;
}