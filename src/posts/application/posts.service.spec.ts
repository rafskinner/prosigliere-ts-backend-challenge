import { NotFoundException } from '@nestjs/common';
import { Post } from '../domain/entities/post.entity';
import { Comment } from '../domain/entities/comment.entity';
import { PostsRepository } from '../domain/repositories/posts.repository';
import { PostsService } from './posts.service';

// Small builders so tests read clearly and stay type-safe (no `any`).
const buildPost = (overrides: Partial<Post> = {}): Post =>
  Object.assign(new Post(), {
    id: 'post-1',
    title: 'Title',
    content: 'Body',
    comments: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

const buildComment = (overrides: Partial<Comment> = {}): Comment =>
  Object.assign(new Comment(), {
    id: 'comment-1',
    content: 'Nice',
    author: 'Bob',
    postId: 'post-1',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

// Unit tests with the repository mocked: they cover the service's own logic — delegation and the
// null -> 404 translation — with no database. The SQL is covered by the integration tests.
describe('PostsService', () => {
  let service: PostsService;
  let repository: jest.Mocked<PostsRepository>;

  beforeEach(() => {
    repository = {
      findAllWithCommentCount: jest.fn(),
      create: jest.fn(),
      findByIdWithComments: jest.fn(),
      addComment: jest.fn(),
    };
    service = new PostsService(repository);
  });

  describe('listPosts', () => {
    it('passes pagination through and returns the repository result', async () => {
      const result = { items: [], total: 0, page: 1, limit: 10 };
      repository.findAllWithCommentCount.mockResolvedValue(result);

      await expect(service.listPosts({ page: 1, limit: 10 })).resolves.toBe(
        result,
      );
      expect(repository.findAllWithCommentCount).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
      });
    });
  });

  describe('createPost', () => {
    it('delegates to the repository and returns the created post', async () => {
      const post = buildPost();
      repository.create.mockResolvedValue(post);

      await expect(
        service.createPost({ title: 'Title', content: 'Body' }),
      ).resolves.toBe(post);
      expect(repository.create).toHaveBeenCalledWith({
        title: 'Title',
        content: 'Body',
      });
    });
  });

  describe('getPost', () => {
    it('returns the post when it exists', async () => {
      const post = buildPost({ comments: [buildComment()] });
      repository.findByIdWithComments.mockResolvedValue(post);

      await expect(service.getPost('post-1')).resolves.toBe(post);
    });

    it('throws NotFoundException with the offending id in the message', async () => {
      repository.findByIdWithComments.mockResolvedValue(null);

      // Reuse the same rejected promise so both assertions hit one service call.
      const result = service.getPost('missing');
      await expect(result).rejects.toBeInstanceOf(NotFoundException); // type
      await expect(result).rejects.toThrow('Post missing not found'); // message
    });
  });

  describe('addComment', () => {
    it('returns the created comment when the post exists', async () => {
      const comment = buildComment();
      repository.addComment.mockResolvedValue(comment);

      await expect(
        service.addComment('post-1', { content: 'Nice', author: 'Bob' }),
      ).resolves.toBe(comment);
      expect(repository.addComment).toHaveBeenCalledWith('post-1', {
        content: 'Nice',
        author: 'Bob',
      });
    });

    it('throws NotFoundException with the offending id in the message', async () => {
      repository.addComment.mockResolvedValue(null);

      const result = service.addComment('missing', {
        content: 'x',
        author: 'y',
      });
      await expect(result).rejects.toBeInstanceOf(NotFoundException); // type
      await expect(result).rejects.toThrow('Post missing not found'); // message
    });
  });
});
