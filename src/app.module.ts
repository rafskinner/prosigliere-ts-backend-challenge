import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { buildTypeOrmOptions } from './config/typeorm.config';
import { HealthModule } from './health/health.module';
import { PostsModule } from './posts/posts.module';

@Module({
  imports: [
    // isGlobal: ConfigService is available everywhere without re-importing. Reads .env.
    ConfigModule.forRoot({ isGlobal: true }),
    // forRootAsync builds the DB connection from injected config (the DB_TYPE sqlite/postgres swap).
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => buildTypeOrmOptions(config),
    }),
    PostsModule,
    HealthModule,
  ],
  providers: [
    // Register the global exception filter through DI (APP_FILTER) rather than in main.ts,
    // so it participates in the module system and could inject dependencies if needed.
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
