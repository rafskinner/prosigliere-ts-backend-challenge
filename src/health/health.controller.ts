import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { DataSource } from 'typeorm';

// Liveness + readiness probe at GET /api/health.
// Returns 200 when healthy and 503 when the database is unreachable, so an orchestrator
// (e.g. Kubernetes) can stop routing traffic to a broken instance.
@ApiTags('health')
@Controller('health')
export class HealthController {
  // TypeORM's DataSource is provided globally once the DB connection is set up in AppModule.
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async check(@Res({ passthrough: true }) res: Response) {
    let database = 'up';
    try {
      // Cheapest possible round-trip to confirm the connection is alive.
      await this.dataSource.query('SELECT 1');
    } catch {
      database = 'down';
    }

    const healthy = database === 'up';
    // @Res({ passthrough: true }) lets us set the status code while STILL returning the body
    // object below (NestJS serializes it as usual).
    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);

    return {
      status: healthy ? 'ok' : 'degraded',
      database,
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    };
  }
}
