import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Post } from './post.entity';

@Entity('comments')
export class Comment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  content: string;

  // Commenter's name. Validated as required in CreateCommentDto.
  @Column({ type: 'varchar', length: 100 })
  author: string;

  // Explicit FK scalar so the adapter can set it without loading the whole Post. `uuid` matches
  // Post.id per driver (uuid on Postgres, varchar on SQLite), so the FK type always matches the PK.
  @Column({ type: 'uuid' })
  postId: string;

  // onDelete CASCADE: deleting a post removes its comments.
  @ManyToOne(() => Post, (post) => post.comments, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'postId' })
  post: Post;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
