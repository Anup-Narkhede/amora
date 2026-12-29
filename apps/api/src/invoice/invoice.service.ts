import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InvoiceService {
  constructor(private prisma: PrismaService) {}

  async create(data: any) {
    const { items, ...invoiceData } = data;

    const tenant = await this.prisma.tenant.findFirst();
    const tenantId = tenant ? tenant.id : 'default-tenant';

    return this.prisma.invoice.create({
      data: {
        ...invoiceData,
        tenantId,
        items: {
          create: (items || []).map((item: any) => ({
            category: item.category || 'General',
            description: item.description,
            quantity: parseInt(item.qty || item.quantity || 1, 10),
            unitPrice: parseFloat(item.rate || item.unitPrice || 0),
            totalPrice: parseFloat(item.qty || item.quantity || 1) * parseFloat(item.rate || item.unitPrice || 0),
          })),
        },
      },
      include: { items: true, patient: true },
    });
  }

  async findAll() {
    return this.prisma.invoice.findMany({
      include: { items: true, patient: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByPatient(patientId: string) {
    return this.prisma.invoice.findMany({
      where: { patientId },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}