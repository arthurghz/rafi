import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true });
  // /api/v1 for everything except the container healthcheck.
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  const port = Number(process.env.API_PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`▶ rafi api listening on :${port} (prefix /api/v1)`);
}

bootstrap();
