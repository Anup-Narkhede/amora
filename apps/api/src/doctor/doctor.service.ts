import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDoctorDto } from './dto/create-doctor.dto';

@Injectable()
export class DoctorService {
  constructor(private prisma: PrismaService) {}

  async create(createDoctorDto: CreateDoctorDto, tenantId: string) {
    const { firstName, lastName, ...rest } = createDoctorDto;
    const fullName = `${firstName} ${lastName}`.trim();

    return this.prisma.doctor.create({
      data: {
        ...rest,
        fullName,
        tenantId,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.doctor.findMany({
      where: { tenantId },
      orderBy: { fullName: 'asc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const doctor = await this.prisma.doctor.findFirst({
      where: { id, tenantId },
    });

    if (!doctor) {
      throw new BadRequestException('Doctor profile not found');
    }

    return doctor;
  }
}