import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { PostsService } from '../application/posts.service';
import { CommentResponse } from './dto/comment-response.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CreatePostDto } from './dto/create-post.dto';
import { PaginatedPostsResponse } from './dto/paginated-posts-response.dto';
import { PostDetailResponse } from './dto/post-detail-response.dto';

// Routes live under /api/posts (global 'api' prefix). Methods map entities to response DTOs.
@ApiTags('posts')
@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Get()
  @ApiOkResponse({ type: PaginatedPostsResponse })
  async listPosts(
    @Query() query: PaginationQueryDto,
  ): Promise<PaginatedPostsResponse> {
    const result = await this.postsService.listPosts({
      page: query.page,
      limit: query.limit,
    });
    return PaginatedPostsResponse.fromResult(result);
  }

  // @Post() returns 201 by default in NestJS, so no explicit @HttpCode needed.
  @Post()
  @ApiCreatedResponse({ type: PostDetailResponse })
  async createPost(@Body() dto: CreatePostDto): Promise<PostDetailResponse> {
    const post = await this.postsService.createPost(dto);
    return PostDetailResponse.fromEntity(post);
  }

  @Get(':id')
  @ApiOkResponse({ type: PostDetailResponse })
  async getPostById(@Param('id') id: string): Promise<PostDetailResponse> {
    const post = await this.postsService.getPost(id);
    return PostDetailResponse.fromEntity(post);
  }

  @Post(':id/comments')
  @ApiCreatedResponse({ type: CommentResponse })
  async addComment(
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
  ): Promise<CommentResponse> {
    const comment = await this.postsService.addComment(id, dto);
    return CommentResponse.fromEntity(comment);
  }
}
