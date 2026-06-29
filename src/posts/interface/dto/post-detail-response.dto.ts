import { ApiProperty } from '@nestjs/swagger';
import { Post } from '../../domain/entities/post.entity';
import { CommentResponse } from './comment-response.dto';

// Returned by GET /api/posts/:id — full post including its comments.
export class PostDetailResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  content: string;

  @ApiProperty({ type: () => [CommentResponse] })
  comments: CommentResponse[];

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static fromEntity(post: Post): PostDetailResponse {
    const dto = new PostDetailResponse();
    dto.id = post.id;
    dto.title = post.title;
    dto.content = post.content;
    // post.comments may be undefined right after creation (no comments loaded yet).
    dto.comments = (post.comments ?? []).map((c) =>
      CommentResponse.fromEntity(c),
    );
    dto.createdAt = post.createdAt;
    dto.updatedAt = post.updatedAt;
    return dto;
  }
}
