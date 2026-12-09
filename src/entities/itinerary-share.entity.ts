import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from "typeorm"
import { Itinerary } from "./itinerary.entity"
import { User } from "./user.entity"

export type ItineraryShareRole = "view" | "edit"

@Entity("itinerary_shares")
@Index(["userId"])
export class ItineraryShare {
  @PrimaryColumn({ type: "int", unsigned: true })
  itineraryId!: number

  @PrimaryColumn({ type: "varchar", length: 191 })
  userId!: string

  @Column({ type: "enum", enum: ["view", "edit"], default: "view" })
  role!: ItineraryShareRole

  @CreateDateColumn({ type: "datetime", precision: 3, default: () => "CURRENT_TIMESTAMP(3)" })
  createdAt!: Date

  @ManyToOne(() => Itinerary, { onDelete: "CASCADE" })
  @JoinColumn({ name: "itineraryId" })
  itinerary!: Itinerary

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "userId" })
  user!: User
}
