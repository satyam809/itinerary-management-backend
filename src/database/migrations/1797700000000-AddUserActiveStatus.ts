import { MigrationInterface, QueryRunner } from "typeorm"

export class AddUserActiveStatus1797700000000 implements MigrationInterface {
  name = "AddUserActiveStatus1797700000000"

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn("users", "isActive"))) {
      await queryRunner.query(`
        ALTER TABLE users
        ADD COLUMN isActive BOOLEAN NOT NULL DEFAULT TRUE
      `)
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasColumn("users", "isActive")) {
      await queryRunner.query("ALTER TABLE users DROP COLUMN isActive")
    }
  }
}
