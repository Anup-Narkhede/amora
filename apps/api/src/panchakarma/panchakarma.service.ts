import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePanchakarmaPlanDto } from './dto/create-panchakarma-plan.dto';
import { SessionStatus } from '@prisma/client';

@Injectable()
export class PanchakarmaService {
  constructor(private prisma: PrismaService) {}

  async create(tenantId: string, dto: CreatePanchakarmaPlanDto) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: dto.patientId, tenantId },
    });
    if (!patient) throw new NotFoundException('Patient not found');

    const doctor = await this.prisma.doctor.findFirst({
      where: { id: dto.doctorId, tenantId },
    });
    if (!doctor) throw new NotFoundException('Doctor not found');

    const sessionsData = [];
    const start = new Date(dto.startDate);

    for (let i = 1; i <= dto.totalDays; i++) {
      const sessionDate = new Date(start);
      sessionDate.setDate(start.getDate() + (i - 1));
      sessionsData.push({
        dayNumber: i,
        scheduledDate: sessionDate,
        status: SessionStatus.PLANNED,
      });
    }

    return this.prisma.panchakarmaPlan.create({
      data: {
        tenantId,
        patientId: dto.patientId,
        doctorId: dto.doctorId,
        prescriptionId: dto.prescriptionId,
        procedureType: dto.procedureType,
        totalDays: dto.totalDays,
        startDate: start,
        notes: dto.notes,
        sessions: {
          create: sessionsData,
        },
      },
      include: {
        patient: true,
        doctor: true,
        sessions: true,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.panchakarmaPlan.findMany({
      where: { tenantId },
      include: {
        patient: true,
        doctor: true,
        sessions: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateSession(tenantId: string, sessionId: string, status: SessionStatus, therapistName?: string, remarks?: string) {
    const session = await this.prisma.panchakarmaSession.findUnique({
      where: { id: sessionId },
      include: { plan: true },
    });

    if (!session || session.plan.tenantId !== tenantId) {
      throw new NotFoundException('Session not found');
    }

    return this.prisma.panchakarmaSession.update({
      where: { id: sessionId },
      data: {
        status,
        therapistName,
        remarks,
      },
    });
  }
}