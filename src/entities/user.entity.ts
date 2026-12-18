import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryColumn,
  UpdateDateColumn,
} from "typeorm"
import { createId } from "@paralleldrive/cuid2"
import { Itinerary } from "./itinerary.entity"

export type UserRole = "user" | "super_admin"

@Entity("users")
export class User {
  @PrimaryColumn({ type: "varchar", length: 191 })
  id!: string

  @BeforeInsert()
  assignId() {
    if (!this.id) {
      this.id = createId()
    }
  }

  @Column({ type: "varchar", length: 255, nullable: true })
  name!: string | null

  @Index({ unique: true })
  @Column({ type: "varchar", length: 255 })
  email!: string

  @Column({ type: "enum", enum: ["user", "super_admin"], default: "user" })
  role!: UserRole

  @Column({ type: "boolean", default: true })
  isActive!: boolean

  @Column({ type: "varchar", length: 255, nullable: true })
  passwordHash!: string | null

  @Column({ type: "datetime", precision: 3, nullable: true })
  emailVerified!: Date | null

  @Column({ type: "varchar", length: 512, nullable: true })
  image!: string | null

  @Index()
  @CreateDateColumn({ type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  createdAt!: Date

  @UpdateDateColumn({
    type: "datetime",
    precision: 3,
    default: () => "CURRENT_TIMESTAMP(3)",
    onUpdate: "CURRENT_TIMESTAMP(3)",
  })
  updatedAt!: Date

  @OneToMany(() => Itinerary, (itinerary) => itinerary.user)
  itineraries!: Itinerary[]
}
