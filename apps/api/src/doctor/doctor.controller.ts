import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { DoctorService } from './doctor.service';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@UseGuards(JwtAuthGuard)
@Controller('doctors')
export class DoctorController {
  constructor(private readonly doctorService: DoctorService) {}

  @Post()
  async create(@Body() createDoctorDto: CreateDoctorDto, @Request() req: any) {
    return this.doctorService.create(createDoctorDto, req.user.tenantId);
  }

  @Get()
  async findAll(@Request() req: any) {
    return this.doctorService.findAll(req.user.tenantId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string, @Request() req: any) {
    return this.doctorService.findOne(id, req.user.tenantId);
  }
}