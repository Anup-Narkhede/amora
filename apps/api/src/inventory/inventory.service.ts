import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInventoryItemDto } from './dto/create-inventory-item.dto';
import { UpdateStockDto } from './dto/update-stock.dto';
import { TransactionType } from '@prisma/client';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  async create(tenantId: string, dto: CreateInventoryItemDto) {
    return this.prisma.inventoryItem.create({
      data: {
        tenantId,
        name: dto.name,
        category: dto.category,
        batchNumber: dto.batchNumber,
        stockQuantity: dto.stockQuantity,
        reorderLevel: dto.reorderLevel ?? 10,
        unitPrice: dto.unitPrice,
        unitOfMeasure: dto.unitOfMeasure,
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : null,
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.inventoryItem.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
  }

  async updateStock(tenantId: string, itemId: string, dto: UpdateStockDto) {
    const item = await this.prisma.inventoryItem.findFirst({
      where: { id: itemId, tenantId },
    });
    if (!item) throw new NotFoundException('Inventory item not found');

    let newQuantity = item.stockQuantity;
    if (dto.type === TransactionType.IN) {
      newQuantity += dto.quantity;
    } else if (dto.type === TransactionType.OUT) {
      if (item.stockQuantity < dto.quantity) {
        throw new BadRequestException('Insufficient stock quantity available');
      }
      newQuantity -= dto.quantity;
    } else if (dto.type === TransactionType.ADJUSTMENT) {
      newQuantity = dto.quantity;
    }

    const [updatedItem] = await this.prisma.$transaction([
      this.prisma.inventoryItem.update({
        where: { id: itemId },
        data: { stockQuantity: newQuantity },
      }),
      this.prisma.stockTransaction.create({
        data: {
          tenantId,
          inventoryItemId: itemId,
          type: dto.type,
          quantity: dto.quantity,
          remarks: dto.remarks,
        },
      }),
    ]);

    return updatedItem;
  }
}