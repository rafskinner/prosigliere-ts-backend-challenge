import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './setup-app';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Global prefix + ValidationPipe — shared with the e2e tests via configureApp.
  configureApp(app);

  // OpenAPI / Swagger UI at /api/docs.
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Blog API')
    .setDescription('RESTful API for blog posts and their comments.')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  // Lets TypeORM close its connection cleanly on SIGTERM/SIGINT (graceful shutdown).
  app.enableShutdownHooks();

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
}
void bootstrap();
