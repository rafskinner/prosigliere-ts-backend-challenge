# Blog API

A small, production-minded REST API for blog **posts** and their **comments**, built with
[NestJS](https://nestjs.com/) + [TypeORM](https://typeorm.io/).

## Endpoints

All routes are under the `/api` prefix.

| Verb | Path                        | Description                                                        | Success |
| ---- | --------------------------- | ------------------------------------------------------------------ | ------- |
| GET  | `/api/posts`                | List posts with their **comment count** (paginated).               | 200     |
| POST | `/api/posts`                | Create a post.                                                     | 201     |
| GET  | `/api/posts/:id`            | Get one post with its `content` and the **list of its comments**.  | 200     |
| POST | `/api/posts/:id/comments`   | Add a comment to a post.                                           | 201     |
| GET  | `/api/health`               | Liveness/readiness probe (pings the DB; `503` if it's down).       | 200/503 |

Interactive API docs (Swagger UI): **http://localhost:3000/api/docs**

## Tech stack

- **NestJS 11** (HTTP framework, DI, modules)
- **TypeORM 1.0** with **SQLite** (default, zero-setup) or **Postgres**
- **class-validator / class-transformer** for request validation
- **Jest** for unit tests
- **Docker / docker-compose** for a production-like Postgres run

## Architecture

The code follows a **ports & adapters (hexagonal)** layout. Each concern lives in its own folder:

```
src/
  main.ts                       # bootstrap: /api prefix, global ValidationPipe, Swagger
  app.module.ts                 # wires modules; conditionally connects the DB
  config/
    typeorm.config.ts           # builds TypeORM options from env (the SQLite/Postgres switch)
    data-source.ts              # standalone DataSource for the migration CLI
  common/
    filters/all-exceptions.filter.ts   # global error handler -> standard JSON envelope
    dto/pagination-query.dto.ts
  posts/
    domain/                     # the model + the contract
      entities/                 #   Post, Comment (TypeORM entities)
      repositories/             #   PostsRepository (abstract class = the "port")
    application/                # business logic
      posts.service.ts          #   uses the port, throws NotFoundException
      posts.service.spec.ts     #   unit tests (repository mocked)
    infrastructure/             # adapter that implements the port
      typeorm-posts.repository.ts
    interface/                  # the REST layer
      posts.controller.ts       #   maps HTTP <-> service, returns response DTOs
      dto/
  migrations/                   # TypeORM migrations
```

**The key idea:** `PostsService` depends only on the abstract `PostsRepository`. The concrete
adapter is wired in `PostsModule`, so the business logic is fully decoupled from how (and where)
data is stored — and unit tests simply substitute a mock for the port.

## Configuration

Copy `.env.example` to `.env` and adjust. Variables:

| Variable         | Values                | Default           | Notes                                                            |
| ---------------- | --------------------- | ----------------- | ---------------------------------------------------------------- |
| `PORT`           | number                | `3000`            | HTTP port.                                                       |
| `DB_TYPE`          | `sqlite` \| `postgres`| `sqlite`          | Which SQL database TypeORM uses.                                            |
| `DB_SYNCHRONIZE`   | `true` \| `false`     | `false`           | Auto-create schema from entities. Off by default (unsafe in prod); use only for throwaway prototyping. |
| `DB_MIGRATIONS_RUN`| `true` \| `false`     | `true`            | Apply pending migrations on startup, so the schema is built from migrations (like Spring Boot + Flyway). |
| `DB_DATABASE`      | string                | `data/dev.sqlite` | SQLite file path, or Postgres database name.                               |
| `DB_HOST`        | string                | `localhost`       | Postgres only.                                                   |
| `DB_PORT`        | number                | `5432`            | Postgres only.                                                   |
| `DB_USERNAME`    | string                | `postgres`        | Postgres only.                                                   |
| `DB_PASSWORD`    | string                | `postgres`        | Postgres only.                                                   |

## Running

Install dependencies first:

```bash
npm install
```

### 1. Local, SQLite (default — zero setup)

```bash
npm run start:dev      # watch mode
# or
npm run build && npm run start:prod
```

A SQLite file is created at `data/dev.sqlite` and the schema is built by running the migrations
on startup (no manual step). The API is at http://localhost:3000/api.

### 2. Docker, Postgres (production-like)

```bash
docker compose up --build
```

Starts Postgres + the API (built from the `Dockerfile`) wired to it via `DB_TYPE=postgres`.
The API waits for Postgres to be healthy before starting. API at http://localhost:3000/api.

## Example requests

```bash
# Create a post
curl -X POST http://localhost:3000/api/posts \
  -H 'Content-Type: application/json' \
  -d '{"title":"Hello World","content":"My first post."}'

# List posts (with comment counts), paginated
curl 'http://localhost:3000/api/posts?page=1&limit=10'

# Add a comment (replace <id>)
curl -X POST http://localhost:3000/api/posts/<id>/comments \
  -H 'Content-Type: application/json' \
  -d '{"content":"Nice post!","author":"Jane Doe"}'

# Get one post with its comments
curl http://localhost:3000/api/posts/<id>
```

### Error format

All errors share one envelope, produced by a global exception filter:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "timestamp": "2026-06-28T03:00:00.000Z",
  "path": "/api/posts",
  "errors": [{ "field": "title", "constraints": ["title should not be empty"] }]
}
```

`errors` is present only for validation failures. A missing post returns `404`; unexpected
errors return `500` with a generic message (the real stack is logged server-side, never returned).

## Tests

```bash
npm test           # unit tests
npm run test:e2e   # integration tests
```

**Unit tests** (`*.spec.ts`) cover the service's logic — delegation to the repository and the
not-found → 404 translation — with the repository **mocked**, so they need no database and run in
milliseconds.

**Integration tests** run via `test:e2e`, both against a throwaway **in-memory SQLite** DB:

- **Resource test** (`test/posts.e2e-spec.ts`) — boots the whole app and drives real HTTP requests
  with supertest, exercising routing, the `ValidationPipe`, the global exception filter, the
  service, the TypeORM adapter and the DB together. NestJS analog of Spring's `@SpringBootTest` +
  `@AutoConfigureMockMvc`. The shared `configureApp()` (`src/setup-app.ts`) keeps the test app
  configured identically to production.
- **Persistence-slice test** (`test/posts.repository.e2e-spec.ts`) — boots *only* the TypeORM layer
  (entities + adapter, no HTTP) and tests the repository directly, where the non-trivial SQL lives
  (the comment-count aggregation, deterministic pagination, relation loading). NestJS analog of
  Spring's `@DataJpaTest` + `@AutoConfigureTestDatabase`.

## Migrations

By default the schema is **migration-driven**: `DB_SYNCHRONIZE=false` and `DB_MIGRATIONS_RUN=true`,
so the app applies any pending migrations on startup (the same model as Spring Boot + Flyway). You
can also run them manually via the CLI:

```bash
npm run migration:run      # apply pending migrations
npm run migration:revert   # roll back the last one
npm run migration:generate -- src/migrations/SomeChange   # generate from entity changes
```

The initial migration (`src/migrations/`) is written with TypeORM's `Table` API, so it produces
the right DDL on both SQLite and Postgres. The numeric filename/class prefix is a JS millisecond
timestamp — TypeORM orders migrations by it and records applied ones in a `migrations` table.

> If you'd rather not write migrations while prototyping, set `DB_SYNCHRONIZE=true` to let TypeORM
> auto-create the schema from entities — but never do this in production (it can drop data).

## Design notes

- **Single list query, no N+1.** `GET /api/posts` counts comments with one `LEFT JOIN ... COUNT
  ... GROUP BY` query rather than a count query per post.
- **DB-agnostic UUIDs.** IDs are stored as `varchar(36)` (generated in app code), so the exact
  same schema works on SQLite and Postgres (Postgres has a native `uuid` type; SQLite doesn't).
- **Response DTOs.** Controllers never serialize entities directly; they map to response DTOs so
  the HTTP contract is decoupled from the database schema.

## Next steps (with more time)

- **Authentication & ownership.** Add a `User` entity + JWT auth. A `Post` would gain an
  owner (`userId` FK) and a `Comment` would link to its author via a `userId` FK (replacing the
  free-text `author`). Add `401/403` handling and an ownership guard so only a post's owner can
  edit/delete it.
- **Operational hardening:** structured request logging and CI pipeline (lint + test + build).
- **More endpoints:** `PUT`/`DELETE` for posts and comments, soft-deletes.
- **Higher REST maturity:** add a `Location` header to `201 Created` responses (pointing at the
  new resource), and introduce HATEOAS hypermedia links (`self`, `comments`, pagination
  next/prev) to reach Richardson Level 3. Deliberately left out here as over-engineering for the
  current scope — the API is resource-oriented with correct verbs/status codes (Level 2).
