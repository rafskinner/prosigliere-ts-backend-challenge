import { ApiProperty } from '@nestjs/swagger';
import { PostListItem } from '../../domain/posts.types';

// One row in GET /api/posts — title + comment count, no body/comments.
export class PostSummaryResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ example: 3 })
  commentCount: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  static fromListItem(item: PostListItem): PostSummaryResponse {
    const dto = new PostSummaryResponse();
    dto.id = item.id;
    dto.title = item.title;
    dto.commentCount = item.commentCount;
    dto.createdAt = item.createdAt;
    dto.updatedAt = item.updatedAt;
    return dto;
  }
}
