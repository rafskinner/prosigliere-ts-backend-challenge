import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { CreatePostData } from '../../domain/posts.types';

// `implements CreatePostData`: the domain owns the input contract; the compiler fails the build
// if this web DTO drifts from it (and the dependency points web -> domain, the correct direction).
export class CreatePostDto implements CreatePostData {
  // Decorator order matters under stopAtFirstError: class-validator evaluates bottom-up, so listing
  // them this way means the first failure reported is the most relevant one —
  // @IsNotEmpty (missing) → @IsString (wrong type) → @MaxLength (too long).
  @ApiProperty({ example: 'My first post', maxLength: 200 })
  @MaxLength(200)
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ example: 'The full body of the blog post.' })
  @IsString()
  @IsNotEmpty()
  content: string;
}
