import { Controller, Get, Post, Body } from '@nestjs/common';
import { PrismaClient, Gender } from '@prisma/client';

const prisma = new PrismaClient();

@Controller('patients')
export class PatientsController {
  
  // GET: Fetch real-time dashboard statistics
  @Get('stats')
  async getStats() {
    // Get the primary tenant directly from PostgreSQL
    const tenant = await prisma.tenant.findFirst();
    
    if (!tenant) {
      return { totalPatients: 0, activePanchakarma: 0, todaysOpd: 0, activeTherapies: [] };
    }

    const totalPatients = await prisma.patient.count({ where: { tenantId: tenant.id } });
    const activePanchakarma = await prisma.panchakarmaPlan.count({ where: { tenantId: tenant.id } });
    const todaysOpd = await prisma.appointment.count({ where: { tenantId: tenant.id } });

    const activeTherapies = await prisma.panchakarmaPlan.findMany({
      where: { tenantId: tenant.id },
      include: { patient: true },
      take: 5,
      orderBy: { createdAt: 'desc' },
    });

    return {
      totalPatients,
      activePanchakarma,
      todaysOpd,
      activeTherapies,
    };
  }

  // GET: Fetch all live patients
  @Get()
  async findAll() {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) return [];

    return await prisma.patient.findMany({
      where: { tenantId: tenant.id },
      include: {
        panchakarmaPlans: true,
        appointments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // POST: Register new patient
  @Post()
  async create(@Body() body: { fullName: string; age?: number; gender: string; phone: string }) {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) throw new Error('Tenant record missing in database.');

    const count = await prisma.patient.count({ where: { tenantId: tenant.id } });
    const uhid = `AMORA-2026-${String(count + 1).padStart(3, '0')}`;

    let mappedGender: Gender = Gender.MALE;
    if (body.gender === 'FEMALE' || body.gender === 'Female') mappedGender = Gender.FEMALE;
    if (body.gender === 'OTHER' || body.gender === 'Other') mappedGender = Gender.OTHER;

    return await prisma.patient.create({
      data: {
        tenantId: tenant.id,
        uhid,
        fullName: body.fullName,
        gender: mappedGender,
        dob: new Date('1990-01-01'),
        phone: body.phone,
      },
    });
  }
}