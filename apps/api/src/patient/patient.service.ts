import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Gender } from '@prisma/client';

@Injectable()
export class PatientService {
  constructor(private prisma: PrismaService) {}

  // 1. Create Patient Record
  async create(dto: any, user?: any) {
    dto = dto || {};
    let tenantId = user?.tenantId || dto?.tenantId;

    if (!tenantId) {
      const defaultTenant = await this.prisma.tenant.findFirst();
      tenantId = defaultTenant?.id;
    }

    const count = await this.prisma.patient.count();
    const uhid = dto.uhid || `UHID-2026-${String(count + 1).padStart(5, '0')}`;

    const rawDob = dto.dob || dto.dateOfBirth;
    const dobValue = rawDob ? new Date(rawDob) : new Date();

    const constructedName = (
      dto.fullName || 
      dto.name || 
      `${dto.firstName || ''} ${dto.lastName || ''}`.trim() || 
      'Patient Record'
    );

    const genderValue = (dto.gender ? String(dto.gender).toUpperCase() : 'FEMALE') as Gender;

    return this.prisma.patient.create({
      data: {
        uhid: uhid,
        fullName: constructedName,
        gender: genderValue,
        phone: String(dto.phone || ''),
        email: dto.email || null, // <-- Email saved here
        dob: dobValue,
        tenant: {
          connect: { id: tenantId },
        },
      },
    });
  }

  // 2. Get All Patients
  async findAll(user?: any) {
    let tenantId = user?.tenantId;

    if (!tenantId) {
      const defaultTenant = await this.prisma.tenant.findFirst();
      tenantId = defaultTenant?.id;
    }

    return this.prisma.patient.findMany({
      where: {
        tenantId: tenantId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // 3. Get Single Patient by ID
  async findOne(id: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { id },
    });

    if (!patient) {
      throw new NotFoundException(`Patient with ID ${id} not found`);
    }

    return patient;
  }
}