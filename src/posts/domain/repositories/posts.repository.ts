import { Comment } from '../entities/comment.entity';
import { Post } from '../entities/post.entity';
import {
  CreateCommentData,
  CreatePostData,
  PaginatedPosts,
  Pagination,
} from '../posts.types';

/**
 * Repository port (hexagonal architecture). An abstract class rather than an `interface` so it can
 * double as a runtime DI token (TS interfaces don't exist at runtime). The TypeORM adapter extends
 * it; tests mock it; swapping persistence is a new adapter + one line in PostsModule.
 */
export abstract class PostsRepository {
  abstract findAllWithCommentCount(
    pagination: Pagination,
  ): Promise<PaginatedPosts>;

  abstract create(data: CreatePostData): Promise<Post>;

  // Returns null when the post does not exist; the service turns that into a 404.
  abstract findByIdWithComments(id: string): Promise<Post | null>;

  // Returns null when the target post does not exist; the service turns that into a 404.
  abstract addComment(
    postId: string,
    data: CreateCommentData,
  ): Promise<Comment | null>;
}
