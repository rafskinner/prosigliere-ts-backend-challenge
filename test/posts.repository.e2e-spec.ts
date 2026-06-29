import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Comment } from '../src/posts/domain/entities/comment.entity';
import { Post } from '../src/posts/domain/entities/post.entity';
import { PostsRepository } from '../src/posts/domain/repositories/posts.repository';
import { TypeOrmPostsRepository } from '../src/posts/infrastructure/typeorm-posts.repository';

// Persistence-slice test: boots ONLY the TypeORM layer (entities + adapter) against in-memory
// SQLite — no controllers/pipes/HTTP — and tests the repository directly. This is where the
// non-trivial SQL lives (comment-count aggregation, relation loading), awkward to assert over HTTP.
describe('TypeOrmPostsRepository (persistence slice)', () => {
  let dataSource: DataSource;
  let repo: PostsRepository;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        // Throwaway in-memory SQLite, schema synced from the entities.
        TypeOrmModule.forRoot({
          type: 'better-sqlite3',
          database: ':memory:',
          synchronize: true,
          entities: [Post, Comment],
        }),
        TypeOrmModule.forFeature([Post, Comment]),
      ],
      // Only the persistence slice: the port bound to its TypeORM adapter. No service/controller.
      providers: [
        { provide: PostsRepository, useClass: TypeOrmPostsRepository },
      ],
    }).compile();

    dataSource = moduleRef.get(DataSource);
    repo = moduleRef.get(PostsRepository);
  });

  afterEach(async () => {
    await dataSource.synchronize(true); // drop + recreate => clean DB per test
  });

  afterAll(async () => {
    await dataSource.destroy(); // close the connection so Jest exits cleanly
  });

  describe('findAllWithCommentCount', () => {
    it('returns each post with its exact comment count (no N+1 miscount)', async () => {
      const a = await repo.create({ title: 'A', content: '...' });
      const b = await repo.create({ title: 'B', content: '...' });
      await repo.addComment(a.id, { content: 'c1', author: 'x' });
      await repo.addComment(a.id, { content: 'c2', author: 'y' });
      // b intentionally has no comments

      const page = await repo.findAllWithCommentCount({ page: 1, limit: 10 });

      expect(page.total).toBe(2);
      const counts = new Map(
        page.items.map((item) => [item.id, item.commentCount]),
      );
      expect(counts.get(a.id)).toBe(2);
      expect(counts.get(b.id)).toBe(0);
    });

    it('paginates deterministically (stable order across pages)', async () => {
      const first = await repo.create({ title: '1', content: '.' });
      const second = await repo.create({ title: '2', content: '.' });

      const p1 = await repo.findAllWithCommentCount({ page: 1, limit: 1 });
      const p2 = await repo.findAllWithCommentCount({ page: 2, limit: 1 });

      expect(p1.items).toHaveLength(1);
      expect(p2.items).toHaveLength(1);
      // each post appears exactly once across the two single-item pages (no dupes, no skips)
      const ids = [p1.items[0].id, p2.items[0].id];
      expect(new Set(ids)).toEqual(new Set([first.id, second.id]));
    });
  });

  describe('findByIdWithComments', () => {
    it('loads the post together with its comments', async () => {
      const post = await repo.create({ title: 'P', content: '.' });
      await repo.addComment(post.id, { content: 'hi', author: 'Jane' });

      const found = await repo.findByIdWithComments(post.id);

      expect(found?.id).toBe(post.id);
      expect(found?.comments).toHaveLength(1);
      expect(found?.comments[0].author).toBe('Jane');
    });

    it('returns null when the post does not exist', async () => {
      expect(await repo.findByIdWithComments('nope')).toBeNull();
    });
  });
});
