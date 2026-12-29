import { Controller, Get, Post, Body, Param, Req } from '@nestjs/common';
import { PatientService } from './patient.service';

@Controller('patients')
export class PatientController {
  constructor(private readonly patientService: PatientService) {}

  @Post()
  create(@Body() dto: any, @Req() req: any) {
    const user = req.user || { tenantId: dto?.tenantId };
    return this.patientService.create(dto, user);
  }

  @Get()
  findAll(@Req() req: any) {
    const user = req.user;
    return this.patientService.findAll(user);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.patientService.findOne(id);
  }
}