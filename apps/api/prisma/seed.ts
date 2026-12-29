import { PrismaClient, Role, Department } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // 1. Create Default Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'amora-wellness' },
    update: {},
    create: {
      name: 'Amora Panchkarma & Wellness Center',
      slug: 'amora-wellness',
    },
  });

  // 2. Hash default password
  const hashedPassword = await bcrypt.hash('12345', 10);

  // 3. Create Admin User
  const admin = await prisma.user.upsert({
    where: { email: 'vivek.tyagi@amora.com' },
    update: {
      password: hashedPassword,
    },
    create: {
      tenantId: tenant.id,
      email: 'vivek.tyagi@amora.com',
      password: hashedPassword,
      fullName: 'Dr. Vivek Tyagi',
      role: Role.ADMIN,
    },
  });

  // 4. Create Doctor Profile
  const doctor = await prisma.doctor.create({
    data: {
      tenantId: tenant.id,
      fullName: 'Dr. Vivek Tyagi',
      email: 'vivek.tyagi@amora.com',
      phone: '9997738731',
      registrationNumber: 'I-99690 E',
      specialization: 'Ayurvedacharya & Panchakarma Specialist',
      department: Department.AYURVEDA,
    },
  });

  console.log('✅ Seeding complete!');
  console.log({
    tenant: tenant.name,
    admin: admin.email,
    doctor: doctor.fullName,
    patientsCount: 0,
  });
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });