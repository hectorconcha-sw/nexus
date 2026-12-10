import 'reflect-metadata';
import './tracing';

import { Logger, RequestMethod } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api/v1', { exclude: [{ path: 'health', method: RequestMethod.GET }] });

  const port = Number(process.env.PORT ?? 4006);
  await app.listen(port, '0.0.0.0');
  Logger.log(`Payments API listening on port ${port}`, 'Bootstrap');
}
void bootstrap();
