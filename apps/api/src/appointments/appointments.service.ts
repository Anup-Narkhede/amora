import { Injectable } from '@nestjs/common';
import { PrismaClient, AppointmentStatus } from '@prisma/client';
import { CreateAppointmentDto } from './dto/create-appointment.dto';

const prisma = new PrismaClient();

@Injectable()
export class AppointmentsService {
  async findAll() {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) return [];

    return await prisma.appointment.findMany({
      where: { tenantId: tenant.id },
      include: { patient: true },
      orderBy: { date: 'asc' },
    });
  }

  async create(dto: CreateAppointmentDto) {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) throw new Error('Tenant record missing in database');

    const combinedNotes = `[${dto.appointmentType}] Doctor: ${dto.therapistOrDoctor}${
      dto.notes ? ` - ${dto.notes}` : ''
    }`;

    // Type-safe payload aligned with standard Prisma Appointment schema
    const appointmentData: any = {
      tenantId: tenant.id,
      patientId: dto.patientId,
      date: new Date(dto.date),
      timeSlot: dto.timeSlot,
      reason: combinedNotes,
      status: AppointmentStatus.SCHEDULED,
    };

    return await prisma.appointment.create({
      data: appointmentData,
    });
  }

  async updateStatus(id: string, status: string) {
    return await prisma.appointment.update({
      where: { id },
      data: { status: status as AppointmentStatus },
    });
  }
}