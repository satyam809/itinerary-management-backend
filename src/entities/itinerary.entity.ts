import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm"
import { User } from "./user.entity"

@Entity("itineraries")
@Index(["userId", "createdAt"])
export class Itinerary {
  @PrimaryGeneratedColumn({ type: "int", unsigned: true })
  id!: number

  @Index()
  @Column({ type: "varchar", length: 191 })
  userId!: string

  @Index()
  @Column({ type: "varchar", length: 255 })
  destination!: string

  @Column({ type: "tinyint", unsigned: true })
  days!: number

  @Column({ type: "varchar", length: 64 })
  destinationType!: string

  @Index()
  @Column({ type: "varchar", length: 64 })
  travelStyle!: string

  @Column({ type: "varchar", length: 64 })
  budget!: string

  @Column({ type: "varchar", length: 255 })
  startingLocation!: string

  @Column({ type: "mediumtext" })
  content!: string

  @CreateDateColumn({ type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  createdAt!: Date

  @UpdateDateColumn({
    type: "datetime",
    precision: 3,
    default: () => "CURRENT_TIMESTAMP(3)",
    onUpdate: "CURRENT_TIMESTAMP(3)",
  })
  updatedAt!: Date

  @ManyToOne(() => User, (user) => user.itineraries, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user!: User
}
