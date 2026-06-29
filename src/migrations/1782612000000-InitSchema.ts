import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

// Initial schema migration. Written with TypeORM's Table API (not raw SQL) so the SAME
// migration emits the correct DDL for each driver — SQLite and Postgres alike.
export class InitSchema1782612000000 implements MigrationInterface {
  name = 'InitSchema1782612000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Timestamp type differs per database; pick the one each driver expects so the schema
    // matches what the entities (@CreateDateColumn/@UpdateDateColumn) describe.
    const isPostgres = queryRunner.connection.options.type === 'postgres';
    const timestampType = isPostgres ? 'timestamp' : 'datetime';
    // UUID columns: native `uuid` on Postgres; varchar(36) on SQLite (which has no uuid type
    // and would otherwise give the column NUMERIC affinity). Matches the timestamp branch above.
    const uuidType = isPostgres ? 'uuid' : 'varchar';
    const uuidLength = isPostgres ? undefined : '36';
    // Primary-key generation differs by driver: Postgres generates UUIDs in the DB via this
    // DEFAULT (gen_random_uuid() is built into PG 13+, no extension needed); SQLite has no such
    // function, so TypeORM generates the UUID in JS instead (hence no default there).
    const uuidDefault = isPostgres ? 'gen_random_uuid()' : undefined;

    await queryRunner.createTable(
      new Table({
        name: 'posts',
        columns: [
          {
            name: 'id',
            type: uuidType,
            length: uuidLength,
            default: uuidDefault,
            isPrimary: true,
          },
          { name: 'title', type: 'varchar', length: '200', isNullable: false },
          { name: 'content', type: 'text', isNullable: false },
          {
            name: 'createdAt',
            type: timestampType,
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updatedAt',
            type: timestampType,
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true, // ifNotExists
    );

    await queryRunner.createTable(
      new Table({
        name: 'comments',
        columns: [
          {
            name: 'id',
            type: uuidType,
            length: uuidLength,
            default: uuidDefault,
            isPrimary: true,
          },
          { name: 'content', type: 'text', isNullable: false },
          { name: 'author', type: 'varchar', length: '100', isNullable: false },
          {
            name: 'postId',
            type: uuidType,
            length: uuidLength,
            isNullable: false,
          },
          {
            name: 'createdAt',
            type: timestampType,
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updatedAt',
            type: timestampType,
            default: 'CURRENT_TIMESTAMP',
          },
        ],
      }),
      true,
    );

    // Index the FK for fast comment lookups / counts per post.
    await queryRunner.createIndex(
      'comments',
      new TableIndex({
        name: 'IDX_comments_postId',
        columnNames: ['postId'],
      }),
    );

    // FK comments.postId -> posts.id, cascade delete (matches the entity relation).
    await queryRunner.createForeignKey(
      'comments',
      new TableForeignKey({
        columnNames: ['postId'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Dropping the table also drops its FK/index; comments first because of the dependency.
    await queryRunner.dropTable('comments');
    await queryRunner.dropTable('posts');
  }
}
