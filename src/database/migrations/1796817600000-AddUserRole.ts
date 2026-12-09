import { MigrationInterface, QueryRunner } from "typeorm"

export class AddUserRole1796817600000 implements MigrationInterface {
  name = "AddUserRole1796817600000"

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE users
      ADD COLUMN role ENUM('user', 'super_admin') NOT NULL DEFAULT 'user'
    `)
    await queryRunner.query(`
      UPDATE users
      SET role = 'super_admin'
      WHERE LOWER(email) = 'satyamshivam570@gmail.com'
    `)
    await queryRunner.query(`
      CREATE TRIGGER TRG_users_assign_super_admin_role
      BEFORE INSERT ON users
      FOR EACH ROW
      SET NEW.role = IF(LOWER(NEW.email) = 'satyamshivam570@gmail.com', 'super_admin', 'user')
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query("DROP TRIGGER IF EXISTS TRG_users_assign_super_admin_role")
    await queryRunner.query("ALTER TABLE users DROP COLUMN role")
  }
}
