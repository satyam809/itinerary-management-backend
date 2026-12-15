import { MigrationInterface, QueryRunner } from "typeorm"

export class AddUserRole1796817600000 implements MigrationInterface {
  name = "AddUserRole1796817600000"

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn("users", "role"))) {
      await queryRunner.query(`
        ALTER TABLE users
        ADD COLUMN role ENUM('user', 'super_admin') NOT NULL DEFAULT 'user'
      `)
    }

    await queryRunner.query(`
      UPDATE users
      SET role = 'super_admin'
      WHERE LOWER(email) = 'satyamshivam570@gmail.com'
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("ALTER TABLE users DROP COLUMN role")
  }
}
