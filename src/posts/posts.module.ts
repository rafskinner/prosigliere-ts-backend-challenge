import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PostsService } from './application/posts.service';
import { Post } from './domain/entities/post.entity';
import { Comment } from './domain/entities/comment.entity';
import { PostsRepository } from './domain/repositories/posts.repository';
import { TypeOrmPostsRepository } from './infrastructure/typeorm-posts.repository';
import { PostsController } from './interface/posts.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Post, Comment])],
  controllers: [PostsController],
  providers: [
    PostsService,
    // THE SEAM: bind the abstract PostsRepository token to its concrete adapter. The service
    // is injected with this and is none the wiser. Swapping persistence later means changing
    // only this line (and adding a new adapter) — the business logic stays untouched.
    { provide: PostsRepository, useClass: TypeOrmPostsRepository },
  ],
})
export class PostsModule {}
