import { ApiProperty } from '@nestjs/swagger';
import { PaginatedPosts } from '../../domain/posts.types';
import { PostSummaryResponse } from './post-summary-response.dto';

// The paginated envelope for the list endpoint.
export class PaginatedPostsResponse {
  @ApiProperty({ type: () => [PostSummaryResponse] })
  items: PostSummaryResponse[];

  @ApiProperty({ example: 42 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 10 })
  limit: number;

  static fromResult(result: PaginatedPosts): PaginatedPostsResponse {
    const dto = new PaginatedPostsResponse();
    dto.items = result.items.map((item) =>
      PostSummaryResponse.fromListItem(item),
    );
    dto.total = result.total;
    dto.page = result.page;
    dto.limit = result.limit;
    return dto;
  }
}
