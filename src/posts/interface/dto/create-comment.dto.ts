import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { CreateCommentData } from '../../domain/posts.types';

// `implements CreateCommentData`: the web DTO must satisfy the domain's input contract, so the
// compiler keeps them in sync (build fails on drift). Dependency points web -> domain.
export class CreateCommentDto implements CreateCommentData {
  @ApiProperty({ example: 'Great write-up, thanks!' })
  @IsString()
  @IsNotEmpty()
  content: string;

  // Decorator order matters under stopAtFirstError: class-validator evaluates bottom-up, so the
  // first failure reported is the most relevant — @IsNotEmpty (missing) → @IsString (wrong type)
  // → @MaxLength (too long).
  @ApiProperty({ example: 'Jane Doe', maxLength: 100 })
  @MaxLength(100)
  @IsString()
  @IsNotEmpty()
  author: string;
}
