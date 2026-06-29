import { Injectable, NotFoundException } from '@nestjs/common';
import { Post } from '../domain/entities/post.entity';
import { Comment } from '../domain/entities/comment.entity';
import {
  CreateCommentData,
  CreatePostData,
  PaginatedPosts,
  Pagination,
} from '../domain/posts.types';
import { PostsRepository } from '../domain/repositories/posts.repository';

@Injectable()
export class PostsService {
  // Depends on the abstract port, never a concrete DB implementation.
  constructor(private readonly postsRepository: PostsRepository) {}

  listPosts(pagination: Pagination): Promise<PaginatedPosts> {
    return this.postsRepository.findAllWithCommentCount(pagination);
  }

  createPost(data: CreatePostData): Promise<Post> {
    return this.postsRepository.create(data);
  }

  async getPost(id: string): Promise<Post> {
    const post = await this.postsRepository.findByIdWithComments(id);
    // null from the repo => 404 (rendered as the standard envelope by the global filter).
    if (!post) {
      throw new NotFoundException(`Post ${id} not found`);
    }
    return post;
  }

  async addComment(postId: string, data: CreateCommentData): Promise<Comment> {
    const comment = await this.postsRepository.addComment(postId, data);
    if (!comment) {
      throw new NotFoundException(`Post ${postId} not found`);
    }
    return comment;
  }
}
