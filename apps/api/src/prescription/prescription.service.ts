import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';

@Injectable()
export class PrescriptionService {
  constructor(private prisma: PrismaService) {}

  async create(tenantId: string, dto: CreatePrescriptionDto) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: dto.patientId, tenantId },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found');
    }

    const doctor = await this.prisma.doctor.findFirst({
      where: { id: dto.doctorId, tenantId },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }

    return this.prisma.prescription.create({
      data: {
        tenantId,
        patientId: dto.patientId,
        doctorId: dto.doctorId,
        appointmentId: dto.appointmentId,
        chiefComplaints: dto.chiefComplaints,
        diagnosis: dto.diagnosis,
        prakriti: dto.prakriti,
        agni: dto.agni,
        notes: dto.notes,
        items: {
          create: dto.items.map((item) => ({
            medicineType: item.medicineType,
            medicineName: item.medicineName,
            dosage: item.dosage,
            frequency: item.frequency,
            duration: item.duration,
            instructions: item.instructions,
          })),
        },
      },
      include: {
        patient: true,
        doctor: true,
        items: true,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.prescription.findMany({
      where: { tenantId },
      include: {
        patient: true,
        doctor: true,
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(tenantId: string, id: string) {
    const prescription = await this.prisma.prescription.findFirst({
      where: { id, tenantId },
      include: {
        patient: true,
        doctor: true,
        items: true,
      },
    });
    if (!prescription) {
      throw new NotFoundException('Prescription not found');
    }
    return prescription;
  }
}