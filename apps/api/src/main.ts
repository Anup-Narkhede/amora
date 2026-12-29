import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  // Enable CORS so Next.js frontend (port 3000) can access NestJS backend
  app.enableCors({
    origin: 'http://localhost:3000',
    credentials: true,
  });

  // Global prefix so routes match /api/patients
  app.setGlobalPrefix('api');

  const port = 4000;
  await app.listen(port);
  console.log(`🚀 Amora HMS Backend running on: http://localhost:${port}/api`);
}
bootstrap();