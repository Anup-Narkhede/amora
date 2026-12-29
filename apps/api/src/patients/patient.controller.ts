import { Controller, Get, Post, Body, Param, Patch, Delete, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

export class CreatePatientDto {
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
}

export class UpdatePatientDto {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
}

@UseGuards(JwtAuthGuard)
@Controller('patients')
export class PatientController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  async create(@Body() createPatientDto: CreatePatientDto) {
    return this.prisma.patient.create({
      data: createPatientDto as any,
    });
  }

  @Get()
  async findAll() {
    return this.prisma.patient.findMany();
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.prisma.patient.findUnique({
      where: { id },
    });
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() updatePatientDto: UpdatePatientDto) {
    return this.prisma.patient.update({
      where: { id },
      data: updatePatientDto as any,
    });
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.prisma.patient.delete({
      where: { id },
    });
  }
}