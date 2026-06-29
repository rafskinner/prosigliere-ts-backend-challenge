import { config as loadEnv } from 'dotenv';
import { join } from 'path';
import { DataSource, DataSourceOptions } from 'typeorm';
import { Post } from '../posts/domain/entities/post.entity';
import { Comment } from '../posts/domain/entities/comment.entity';

// The TypeORM CLI (migrations) runs OUTSIDE the NestJS app, so it can't use ConfigService.
// We load .env ourselves and export a plain DataSource the CLI can import via the -d flag.
loadEnv();

const type = process.env.DB_TYPE ?? 'sqlite';

// __dirname resolves to dist/config at runtime, so the glob finds the compiled migrations
// in dist/migrations. The {ts,js} pattern also works if you run the source via ts-node.
const common = {
  entities: [Post, Comment],
  migrations: [join(__dirname, '..', 'migrations', '*.{ts,js}')],
  synchronize: false, // migrations own the schema — never auto-sync in this path
};

const options: DataSourceOptions =
  type === 'postgres'
    ? {
        type: 'postgres',
        host: process.env.DB_HOST ?? 'localhost',
        port: parseInt(process.env.DB_PORT ?? '5432', 10),
        username: process.env.DB_USERNAME ?? 'postgres',
        password: process.env.DB_PASSWORD ?? 'postgres',
        database: process.env.DB_DATABASE ?? 'blog',
        ...common,
      }
    : {
        type: 'better-sqlite3',
        database: process.env.DB_DATABASE ?? 'data/dev.sqlite',
        ...common,
      };

export default new DataSource(options);
