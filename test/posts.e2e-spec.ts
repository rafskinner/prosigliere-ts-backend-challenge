import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { PostsRepository } from '../src/posts/domain/repositories/posts.repository';
import { configureApp } from '../src/setup-app';

// Resource integration test: boots the whole app against a throwaway in-memory SQLite DB and
// drives real HTTP requests via supertest (routing, validation, error filter, service, DB).
//
// GET tests seed data directly through the repository port, not the POST endpoint, so a bug in
// create fails only the create test instead of cascading. POST is exercised in its own test.
describe('Posts (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let posts: PostsRepository;

  beforeAll(async () => {
    // Throwaway in-memory SQLite; synchronize builds the schema from the entities. Set BEFORE
    // the module is created so AppModule's TypeORM factory reads these (process.env wins over .env).
    process.env.DB_TYPE = 'sqlite';
    process.env.DB_DATABASE = ':memory:';
    process.env.DB_SYNCHRONIZE = 'true';
    process.env.DB_MIGRATIONS_RUN = 'false';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app); // exact same prefix + ValidationPipe as production
    await app.init();

    dataSource = app.get(DataSource);
    posts = app.get(PostsRepository); // for seeding test data without going through HTTP
  });

  afterEach(async () => {
    // Drop + recreate the schema so each test starts from a clean database.
    await dataSource.synchronize(true);
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();

  describe('POST /api/posts', () => {
    it('creates a post (201)', async () => {
      const res = await request(server())
        .post('/api/posts')
        .send({ title: 'Hello', content: 'World' })
        .expect(201);

      expect(res.body).toMatchObject({
        title: 'Hello',
        content: 'World',
        comments: [],
      });
      expect(res.body.id).toEqual(expect.any(String));
    });

    it('rejects invalid input with the 400 envelope', async () => {
      const res = await request(server())
        .post('/api/posts')
        .send({ content: 'no title' })
        .expect(400);

      expect(res.body).toMatchObject({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Validation failed',
        path: '/api/posts',
      });
      expect(res.body.errors).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'title' })]),
      );
    });
  });

  describe('GET /api/posts', () => {
    it('returns an empty, well-formed page when there are no posts', async () => {
      const res = await request(server()).get('/api/posts').expect(200);

      expect(res.body).toEqual({ items: [], total: 0, page: 1, limit: 10 });
    });

    it('lists posts with their comment count', async () => {
      const post = await posts.create({ title: 'P', content: 'C' });
      await posts.addComment(post.id, { content: 'hi', author: 'Jane' });

      const res = await request(server()).get('/api/posts').expect(200);

      expect(res.body.total).toBe(1);
      expect(res.body.items[0]).toMatchObject({ id: post.id, commentCount: 1 });
    });

    it('paginates: limit 1 yields one item per page across two pages', async () => {
      await posts.create({ title: 'First', content: 'C' });
      await posts.create({ title: 'Second', content: 'C' });

      const page1 = await request(server())
        .get('/api/posts?page=1&limit=1')
        .expect(200);
      const page2 = await request(server())
        .get('/api/posts?page=2&limit=1')
        .expect(200);

      expect(page1.body).toMatchObject({ total: 2, page: 1, limit: 1 });
      expect(page2.body).toMatchObject({ total: 2, page: 2, limit: 1 });
      expect(page1.body.items).toHaveLength(1);
      expect(page2.body.items).toHaveLength(1);

      // The two pages return different posts that together cover both seeded posts.
      const ids = [page1.body.items[0].id, page2.body.items[0].id];
      expect(new Set(ids).size).toBe(2);
    });
  });

  describe('GET /api/posts/:id', () => {
    it('returns a post with its comments', async () => {
      const post = await posts.create({ title: 'P', content: 'C' });
      await posts.addComment(post.id, { content: 'nice', author: 'Bob' });

      const res = await request(server())
        .get(`/api/posts/${post.id}`)
        .expect(200);

      expect(res.body.comments).toHaveLength(1);
      expect(res.body.comments[0]).toMatchObject({
        content: 'nice',
        author: 'Bob',
      });
    });

    it('returns the 404 envelope for a missing post', async () => {
      const res = await request(server())
        .get('/api/posts/does-not-exist')
        .expect(404);

      expect(res.body).toMatchObject({
        statusCode: 404,
        error: 'Not Found',
        message: 'Post does-not-exist not found',
        path: '/api/posts/does-not-exist',
      });
    });
  });

  describe('POST /api/posts/:id/comments', () => {
    it('adds a comment to an existing post (201)', async () => {
      const post = await posts.create({ title: 'P', content: 'C' });

      const res = await request(server())
        .post(`/api/posts/${post.id}/comments`)
        .send({ content: 'Great post', author: 'Jane' })
        .expect(201);

      expect(res.body).toMatchObject({ content: 'Great post', author: 'Jane' });
      expect(res.body.id).toEqual(expect.any(String));

      // confirm it actually reached the database (read back through the port)
      const reloaded = await posts.findByIdWithComments(post.id);
      expect(reloaded?.comments).toHaveLength(1);
    });

    it('returns 404 when the target post does not exist', async () => {
      await request(server())
        .post('/api/posts/missing/comments')
        .send({ content: 'x', author: 'y' })
        .expect(404);
    });
  });
});
