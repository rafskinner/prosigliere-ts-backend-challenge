import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { join } from 'path';
import { Post } from '../posts/domain/entities/post.entity';
import { Comment } from '../posts/domain/entities/comment.entity';

// Builds the TypeORM options from env: flip DB_TYPE and the same entities/queries run on
// SQLite or Postgres.
export function buildTypeOrmOptions(
  config: ConfigService,
): TypeOrmModuleOptions {
  const type = config.get<string>('DB_TYPE', 'sqlite');

  // Production-correct defaults: synchronize OFF (never let TypeORM mutate the schema from
  // entities — it can drop data), migrationsRun ON so pending migrations apply on startup.
  // Net effect: the schema is always built from migrations. Both are env-overridable.
  const synchronize = config.get<string>('DB_SYNCHRONIZE', 'false') === 'true';
  const migrationsRun =
    config.get<string>('DB_MIGRATIONS_RUN', 'true') === 'true';

  const common = {
    entities: [Post, Comment],
    // __dirname is dist/config at runtime, so this resolves to the compiled dist/migrations.
    migrations: [join(__dirname, '..', 'migrations', '*.{ts,js}')],
    synchronize,
    migrationsRun,
  };

  if (type === 'postgres') {
    return {
      type: 'postgres',
      host: config.get<string>('DB_HOST', 'localhost'),
      port: parseInt(config.get<string>('DB_PORT', '5432'), 10),
      username: config.get<string>('DB_USERNAME', 'postgres'),
      password: config.get<string>('DB_PASSWORD', 'postgres'),
      database: config.get<string>('DB_DATABASE', 'blog'),
      ...common,
    };
  }

  // Default: file-based SQLite via the better-sqlite3 driver — zero infrastructure.
  return {
    type: 'better-sqlite3',
    database: config.get<string>('DB_DATABASE', 'data/dev.sqlite'),
    ...common,
  };
}
