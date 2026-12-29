import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '@prisma/client';
import { BillingService } from './billing.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('billing')
export class BillingController {
  constructor(private billingService: BillingService) {}

  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.RECEPTIONIST)
  @Post()
  create(@Request() req: any, @Body() dto: CreateInvoiceDto) {
    return this.billingService.create(req.user.tenantId, dto);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.RECEPTIONIST)
  @Get()
  findAll(@Request() req: any) {
    return this.billingService.findAll(req.user.tenantId);
  }

  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.RECEPTIONIST)
  @Get(':id')
  findOne(@Request() req: any, @Param('id') id: string) {
    return this.billingService.findOne(req.user.tenantId, id);
  }
}