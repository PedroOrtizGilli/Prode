import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from './app.module';

let cachedServer: any;

function configurarApp(app: INestApplication) {
  app.setGlobalPrefix('api');

  const origenes = process.env.CORS_ORIGIN?.split(',')
    .map((origen) => origen.trim())
    .filter(Boolean);

  app.enableCors({
    origin: origenes?.length ? origenes : true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
}

async function crearApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule);
  configurarApp(app);
  await app.init();
  return app;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configurarApp(app);

  const puerto = Number(process.env.PORT ?? 3000);
  await app.listen(puerto);

  console.log(`Prode API corriendo en http://localhost:${puerto}/api`);
}

// Handler para Vercel (serverless)
export default async function handler(req: any, res: any) {
  if (!cachedServer) {
    const app = await crearApp();
    cachedServer = app.getHttpAdapter().getInstance();
  }
  return cachedServer(req, res);
}

// Ejecución local (no en Vercel)
if (!process.env.VERCEL) {
  void bootstrap();
}
