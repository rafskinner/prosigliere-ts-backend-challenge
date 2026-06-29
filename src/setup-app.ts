import {
  BadRequestException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';

// Shared application configuration applied to BOTH the real app (main.ts) and the e2e test app.
// Keeping it here — instead of inline in bootstrap() — means the integration tests exercise the
// exact same global prefix and validation behaviour as production. (The global exception filter
// is registered via APP_FILTER in AppModule, so it applies automatically and isn't repeated here.)
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');

  // Validate every DTO and reject bad input with 400 before the controller runs.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip properties not declared on the DTO
      forbidNonWhitelisted: true, // 400 if the client sends unknown properties
      transform: true, // turn plain JSON / query strings into DTO class instances (+ @Type)
      stopAtFirstError: true, // one message per field (the first failing rule), not a pile-up
      // Shape validation failures into our per-field error array. The global exception filter
      // then renders the standard envelope with these under `errors`.
      exceptionFactory: (errors) => {
        const fieldErrors = errors.map((error) => ({
          field: error.property,
          constraints: Object.values(error.constraints ?? {}),
        }));
        return new BadRequestException({
          message: 'Validation failed',
          errors: fieldErrors,
        });
      },
    }),
  );
}
