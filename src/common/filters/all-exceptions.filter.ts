import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

// One field-level validation error in the response envelope.
interface FieldError {
  field: string;
  constraints: string[];
}

// Human-readable reason phrase per status code, so the envelope's `error` field is consistent
// regardless of how the exception was thrown.
const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
};

/**
 * Single app-wide error handler. @Catch() (no argument) catches everything; registered globally
 * via APP_FILTER in AppModule, so 400s, 404s and unexpected 500s all render in one JSON shape.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected error occurred';
    let errors: FieldError[] | undefined;

    if (exception instanceof HttpException) {
      // Known HTTP errors (NotFoundException, BadRequestException, ...). getResponse() is
      // either a string or an object depending on how the exception was constructed.
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        message = res;
      } else if (res && typeof res === 'object') {
        const body = res as Record<string, unknown>;

        if (Array.isArray(body.errors)) {
          // Our ValidationPipe (main.ts) produced structured per-field errors.
          errors = body.errors as FieldError[];
          message =
            typeof body.message === 'string'
              ? body.message
              : 'Validation failed';
        } else if (Array.isArray(body.message)) {
          // Fallback: NestJS's default ValidationPipe puts messages in a plain string array.
          message = 'Validation failed';
          errors = (body.message as string[]).map((m) => ({
            field: '',
            constraints: [m],
          }));
        } else if (typeof body.message === 'string') {
          message = body.message;
        }
      }
    } else {
      // Anything that's not an HttpException is unexpected: log the real error (with stack)
      // server-side for debugging, but NEVER expose it to the client (info-leak / not safe).
      this.logger.error(
        exception instanceof Error
          ? (exception.stack ?? exception.message)
          : String(exception),
      );
    }

    const payload = {
      statusCode: status,
      error: STATUS_TEXT[status] ?? 'Error',
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      ...(errors ? { errors } : {}),
    };

    response.status(status).json(payload);
  }
}
