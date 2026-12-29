import { Controller, Get, Post, Body } from '@nestjs/common';
import { PrismaClient, PanchakarmaType } from '@prisma/client';

const prisma = new PrismaClient();

@Controller('panchakarma')
export class PanchakarmaController {

  // GET: Fetch all active Panchakarma plans with patient details
  @Get()
  async findAll() {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) return [];

    return await prisma.panchakarmaPlan.findMany({
      where: { tenantId: tenant.id },
      include: { patient: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // POST: Create a new Panchakarma therapy plan
  @Post()
  async create(@Body() body: { patientId: string; procedureType: string; totalDays: number; notes?: string }) {
    const tenant = await prisma.tenant.findFirst();
    if (!tenant) throw new Error('Tenant missing');

    // Fetch existing user/doctor or create a default doctor user for the tenant
    let doctor = await prisma.user.findFirst({
      where: { tenantId: tenant.id },
    });

    if (!doctor) {
      doctor = await prisma.user.create({
        data: {
          tenantId: tenant.id,
          email: 'dr.vivek@amorawellness.com',
          role: 'DOCTOR',
          password: 'defaultpassword123',
        },
      });
    }

    // Map incoming string to Prisma PanchakarmaType Enum
    let pType: PanchakarmaType = PanchakarmaType.ABHYANGA;
    const typeStr = (body.procedureType || '').toUpperCase();

    if (typeStr.includes('SHIRODHARA')) pType = PanchakarmaType.SHIRODHARA;
    else if (typeStr.includes('VAMANA')) pType = PanchakarmaType.VAMANA;
    else if (typeStr.includes('VIRECHANA')) pType = PanchakarmaType.VIRECHANA;
    else if (typeStr.includes('BASTI')) pType = PanchakarmaType.BASTI;
    else if (typeStr.includes('NASYA')) pType = PanchakarmaType.NASYA;
    else if (typeStr.includes('RAKTAMOKSHANA')) pType = PanchakarmaType.RAKTAMOKSHANA;
    else if (typeStr.includes('ABHYANGA')) pType = PanchakarmaType.ABHYANGA;

    return await prisma.panchakarmaPlan.create({
      data: {
        tenantId: tenant.id,
        patientId: body.patientId,
        doctorId: doctor.id,
        procedureType: pType,
        totalDays: Number(body.totalDays) || 7,
        notes: body.notes || '',
        startDate: new Date(),
      },
      include: { patient: true },
    });
  }
}