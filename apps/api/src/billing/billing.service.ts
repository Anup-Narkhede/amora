import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentStatus } from '@prisma/client';

@Injectable()
export class BillingService {
  constructor(private prisma: PrismaService) {}

  async create(tenantId: string, dto: any) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: dto.patientId, tenantId },
    });
    if (!patient) throw new NotFoundException('Patient not found');

    let subtotal = 0;
    const formattedItems = (dto.items || []).map((item: any) => {
      const quantity = parseInt(item.quantity || item.qty || 1, 10);
      const unitPrice = parseFloat(item.unitPrice || item.rate || 0);
      const totalPrice = quantity * unitPrice;
      subtotal += totalPrice;
      return {
        category: item.category || 'General',
        description: item.description,
        quantity,
        unitPrice,
        totalPrice,
      };
    });

    const isGst = dto.isGst || false;
    const gstTax = isGst ? Math.round(subtotal * 0.05) : 0;
    const grandTotal = subtotal + gstTax;
    const advancePaid = parseFloat(dto.advancePaid || dto.paidAmount || 0);
    const balanceDue = grandTotal - advancePaid;

    let status: PaymentStatus = PaymentStatus.PENDING;
    if (balanceDue <= 0) {
      status = PaymentStatus.PAID;
    } else if (advancePaid > 0) {
      status = PaymentStatus.PARTIAL;
    }

    return this.prisma.invoice.create({
      data: {
        tenantId,
        patientId: dto.patientId,
        appointmentId: dto.appointmentId,
        invoiceNumber: dto.invoiceNumber || `AMORA-${Math.floor(100000 + Math.random() * 900000)}`,
        billingType: dto.billingType || 'INTERIM',
        subtotal,
        gstTax,
        grandTotal,
        advancePaid,
        balanceDue,
        paymentMode: dto.paymentMode || 'UPI / QR',
        isGst,
        status,
        notes: dto.notes,
        items: {
          create: formattedItems,
        },
      },
      include: {
        patient: true,
        items: true,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.invoice.findMany({
      where: { tenantId },
      include: {
        patient: true,
        items: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(tenantId: string, id: string) {
    const invoice = await this.prisma.invoice.findFirst({
      where: { id, tenantId },
      include: {
        patient: true,
        items: true,
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    return invoice;
  }
}