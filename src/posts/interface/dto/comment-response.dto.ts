import { ApiProperty } from '@nestjs/swagger';
import { Comment } from '../../domain/entities/comment.entity';

// Response DTOs exist so we control EXACTLY what leaves the API. We never serialize entities
// directly — that would leak internal columns/relations and couple our HTTP contract to the DB
// schema. The static `fromEntity` mapper builds the DTO from a domain entity.
export class CommentResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  content: string;

  @ApiProperty()
  author: string;

  @ApiProperty()
  createdAt: Date;

  static fromEntity(comment: Comment): CommentResponse {
    const dto = new CommentResponse();
    dto.id = comment.id;
    dto.content = comment.content;
    dto.author = comment.author;
    dto.createdAt = comment.createdAt;
    return dto;
  }
}
