import { Controller, Get, Post, Body } from '@nestjs/common';
import { PrismaClient, MedicineType } from '@prisma/client';

const prisma = new PrismaClient();

@Controller('prescriptions')
export class PrescriptionsController {

  // GET: Fetch all prescriptions with patient, doctor, and items
  @Get()
  async findAll() {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) return [];

    return await prisma.prescription.findMany({
      where: { tenantId: tenant.id },
      include: { patient: true, doctor: true, items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // POST: Create a new prescription with items
  @Post()
  async create(@Body() body: { 
    patientId: string; 
    diagnosis?: string; 
    chiefComplaints?: string;
    prakriti?: string;
    agni?: string;
    notes?: string;
    items?: { medicineName: string; dosage: string; frequency: string; duration: string; medicineType?: MedicineType; instructions?: string }[];
  }) {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) throw new Error('Tenant missing');

    // Find or create default Doctor record for this tenant
    let doctor = await prisma.doctor.findFirst({
      where: { tenantId: tenant.id },
    });

    if (!doctor) {
      doctor = await prisma.doctor.create({
        data: {
          tenantId: tenant.id,
          fullName: 'Dr. Vivek Tyagi',
          email: 'dr.vivek@amorawellness.com',
          phone: '9876543210',
          registrationNumber: 'AYU-2026-001',
          specialization: 'Panchakarma & Ayurveda',
        },
      });
    }

    return await prisma.prescription.create({
      data: {
        tenantId: tenant.id,
        patientId: body.patientId,
        doctorId: doctor.id,
        diagnosis: body.diagnosis,
        chiefComplaints: body.chiefComplaints,
        prakriti: body.prakriti,
        agni: body.agni,
        notes: body.notes,
        items: {
          create: (body.items || []).map((item) => ({
            medicineName: item.medicineName,
            dosage: item.dosage,
            frequency: item.frequency,
            duration: item.duration,
            medicineType: item.medicineType || MedicineType.AYURVEDIC_CHURNA,
            instructions: item.instructions,
          })),
        },
      },
      include: { patient: true, doctor: true, items: true },
    });
  }
}