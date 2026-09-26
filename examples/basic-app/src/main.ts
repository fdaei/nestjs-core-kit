import 'reflect-metadata';

import { createValidationPipe } from '@my-org/nest-core';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppConfig } from './app.config';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(createValidationPipe());
  app.enableShutdownHooks();

  const { PORT } = app.get(AppConfig);
  await app.listen(PORT);
  Logger.log(`Listening on http://localhost:${PORT}`, 'Bootstrap');
}

void bootstrap();
