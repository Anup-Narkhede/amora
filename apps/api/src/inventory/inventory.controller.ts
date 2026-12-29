import { Controller, Get, Post, Body, Patch, Param, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@prisma/client';
import { InventoryService } from './inventory.service';
import { CreateInventoryItemDto } from './dto/create-inventory-item.dto';
import { UpdateStockDto } from './dto/update-stock.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.RECEPTIONIST)
  @Post()
  create(@Request() req: any, @Body() dto: CreateInventoryItemDto) {
    return this.inventoryService.create(req.user.tenantId, dto);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.DOCTOR, Role.RECEPTIONIST)
  @Get()
  findAll(@Request() req: any) {
    return this.inventoryService.findAll(req.user.tenantId);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.RECEPTIONIST)
  @Patch(':id/stock')
  updateStock(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateStockDto,
  ) {
    return this.inventoryService.updateStock(req.user.tenantId, id, dto);
  }
}