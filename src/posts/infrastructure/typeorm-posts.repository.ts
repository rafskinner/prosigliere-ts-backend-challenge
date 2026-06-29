import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Post } from '../domain/entities/post.entity';
import { Comment } from '../domain/entities/comment.entity';
import {
  CreateCommentData,
  CreatePostData,
  PaginatedPosts,
  Pagination,
} from '../domain/posts.types';
import { PostsRepository } from '../domain/repositories/posts.repository';

// TypeORM adapter implementing the PostsRepository port.
@Injectable()
export class TypeOrmPostsRepository extends PostsRepository {
  constructor(
    @InjectRepository(Post)
    private readonly posts: Repository<Post>,
    @InjectRepository(Comment)
    private readonly comments: Repository<Comment>,
  ) {
    super();
  }

  async findAllWithCommentCount({
    page,
    limit,
  }: Pagination): Promise<PaginatedPosts> {
    // Count comments per post in ONE query via a LEFT JOIN + COUNT + GROUP BY, instead of
    // querying comments separately for each post (the classic N+1 problem). getRawAndEntities()
    // gives us the mapped Post entities AND the raw rows (where the COUNT alias lives), in
    // matching order. GROUP BY post.id is valid on both Postgres and SQLite because every other
    // selected post column is functionally dependent on the primary key.
    const offset = (page - 1) * limit;
    const { entities, raw } = await this.posts
      .createQueryBuilder('post')
      .leftJoin('post.comments', 'comment')
      .addSelect('COUNT(comment.id)', 'commentCount')
      .groupBy('post.id')
      // Order newest-first, with id as a unique tiebreaker so pagination is deterministic even
      // when posts share a createdAt (SQLite timestamps have second precision).
      .orderBy('post.createdAt', 'DESC')
      .addOrderBy('post.id', 'DESC')
      .offset(offset)
      .limit(limit)
      .getRawAndEntities();

    // raw is typed `any[]` by TypeORM; narrow it to the shape we actually read (the COUNT alias).
    const rawRows = raw as Array<{ commentCount: string | number }>;

    // total is the number of posts (not affected by pagination) for the response metadata.
    const total = await this.posts.count();

    return {
      items: entities.map((post, index) => ({
        id: post.id,
        title: post.title,
        // COUNT comes back as a string on Postgres (bigint) and a number on SQLite; Number() handles both.
        commentCount: Number(rawRows[index]?.commentCount ?? 0),
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
      })),
      total,
      page,
      limit,
    };
  }

  create(data: CreatePostData): Promise<Post> {
    const post = this.posts.create({
      title: data.title,
      content: data.content,
    });
    return this.posts.save(post);
  }

  async findByIdWithComments(id: string): Promise<Post | null> {
    const post = await this.posts.findOne({
      where: { id },
      relations: { comments: true },
    });
    if (!post) {
      return null;
    }
    // Sort comments oldest-first for a stable, predictable response order.
    post.comments.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    return post;
  }

  async addComment(
    postId: string,
    data: CreateCommentData,
  ): Promise<Comment | null> {
    // Verify the parent post exists before inserting; otherwise signal "not found" to the service.
    const postExists = await this.posts.existsBy({ id: postId });
    if (!postExists) {
      return null;
    }
    const comment = this.comments.create({
      content: data.content,
      author: data.author,
      postId,
    });
    return this.comments.save(comment);
  }
}
