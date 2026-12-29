import { Module } from '@nestjs/common';
import { PanchakarmaController } from './panchakarma.controller';

@Module({
  controllers: [PanchakarmaController],
})
export class PanchakarmaModule {}