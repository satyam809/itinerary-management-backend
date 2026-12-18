import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { BUDGETS, DESTINATION_TYPES, TRAVEL_STYLES } from "../../itinerary/itinerary.options"

export class ErrorResponse {
  @ApiProperty({ example: "Request failed" })
  error!: string

  @ApiPropertyOptional({ example: "Additional error details" })
  detail?: string
}

export class PublicUserResponse {
  @ApiProperty({ example: "clx1234567890abcdefghijk" })
  id!: string

  @ApiProperty({ example: "traveler@example.com" })
  email!: string

  @ApiProperty({ enum: ["user", "super_admin"], example: "user" })
  role!: "user" | "super_admin"

  @ApiProperty({ example: "Alex Traveler", nullable: true })
  name!: string | null

  @ApiProperty({ example: "https://example.com/avatar.jpg", nullable: true })
  image!: string | null
}

export class GoogleLoginResponse {
  @ApiProperty({ description: "Bearer token for authenticated API requests" })
  token!: string

  @ApiProperty({ type: PublicUserResponse })
  user!: PublicUserResponse
}

export class CurrentUserResponse {
  @ApiProperty({ type: PublicUserResponse })
  user!: PublicUserResponse
}

export class DashboardStatsResponse {
  @ApiProperty({ example: 120 })
  totalItineraries!: number

  @ApiProperty({ example: 85 })
  totalShares!: number

  @ApiProperty({ example: 42, description: "Total registered users for super admins; collaborators for regular users." })
  totalUsers!: number

  @ApiProperty({ example: 8 })
  itinerariesToday!: number

  @ApiProperty({ example: 5 })
  sharesToday!: number
}

export class GenerateItineraryRequest {
  @ApiProperty({ example: "Kyoto, Japan", maxLength: 255 })
  destination!: string

  @ApiProperty({ example: "Tokyo, Japan", maxLength: 255 })
  startingLocation!: string

  @ApiProperty({ example: 5, minimum: 1, maximum: 30 })
  numberOfDays!: number

  @ApiProperty({ enum: DESTINATION_TYPES.map(({ value }) => value), example: "historical" })
  destinationType!: string

  @ApiProperty({ enum: TRAVEL_STYLES.map(({ value }) => value), example: "cultural" })
  travelStyle!: string

  @ApiProperty({ enum: BUDGETS.map(({ value }) => value), example: "mid-range" })
  budget!: string
}

export class UpdateItineraryRequest extends GenerateItineraryRequest {
  @ApiPropertyOptional({ description: "Replacement itinerary content; omitted or blank content is left unchanged." })
  content?: string
}

export class ItineraryResponse {
  @ApiProperty({ example: 42 })
  id!: number

  @ApiProperty({ enum: ["owner", "view", "edit"], example: "owner" })
  accessRole!: "owner" | "view" | "edit"

  @ApiProperty({ example: "clx1234567890abcdefghijk" })
  userId!: string

  @ApiProperty({ example: "Kyoto, Japan" })
  destination!: string

  @ApiProperty({ example: 5 })
  days!: number

  @ApiProperty({ example: "historical" })
  destinationType!: string

  @ApiProperty({ example: "cultural" })
  travelStyle!: string

  @ApiProperty({ example: "mid-range" })
  budget!: string

  @ApiProperty({ example: "Tokyo, Japan" })
  startingLocation!: string

  @ApiProperty({ example: "## Day 1\nVisit the historic district..." })
  content!: string

  @ApiProperty({ example: "2025-01-15T10:30:00.000Z", format: "date-time" })
  createdAt!: Date

  @ApiProperty({ example: "2025-01-15T10:30:00.000Z", format: "date-time" })
  updatedAt!: Date
}

export class GeneratedItinerarySummary {
  @ApiProperty({ example: 42 })
  id!: number

  @ApiProperty({ example: "Kyoto, Japan" })
  destination!: string

  @ApiProperty({ example: 5 })
  days!: number

  @ApiProperty({ example: "historical" })
  destinationType!: string

  @ApiProperty({ example: "cultural" })
  travelStyle!: string

  @ApiProperty({ example: "mid-range" })
  budget!: string

  @ApiProperty({ example: "Tokyo, Japan" })
  startingLocation!: string
}

export class GenerateItineraryResponse {
  @ApiProperty({ example: "## Day 1\nVisit the historic district..." })
  text!: string

  @ApiProperty({
    description: "Raw response returned by the itinerary generation provider.",
    oneOf: [{ type: "object", additionalProperties: true }, { type: "string" }],
  })
  raw!: Record<string, unknown> | string

  @ApiProperty({ type: GeneratedItinerarySummary })
  itinerary!: GeneratedItinerarySummary
}

export class PlaceSuggestionResponse {
  @ApiPropertyOptional({ example: 123456 })
  place_id?: number

  @ApiProperty({ example: "Kyoto, Japan" })
  display_name!: string

  @ApiProperty({ example: "35.0116" })
  lat!: string

  @ApiProperty({ example: "135.7681" })
  lon!: string
}

export class PhotoSearchResponse {
  @ApiProperty({ example: "https://images.unsplash.com/photo-example", nullable: true })
  url!: string | null
}

export class EmptyUsersResponse {
  @ApiProperty({
    description: "Always empty; retained for backwards compatibility.",
    type: "array",
    items: { type: "object", additionalProperties: false },
    example: [],
  })
  users!: Record<string, never>[]
}

export class UserRecordResponse extends PublicUserResponse {
  @ApiProperty({ example: true })
  isActive!: boolean

  @ApiProperty({ example: "2026-12-18T10:00:00.000Z", format: "date-time" })
  createdAt!: Date
}

export class UserListRecordResponse extends UserRecordResponse {
  @ApiProperty({ example: 12, description: "Number of itineraries created by this user." })
  createdItinerariesCount!: number

  @ApiProperty({ example: 5, description: "Number of this user's itineraries shared with at least one other user." })
  sharedItinerariesCount!: number
}

export class UsersResponse {
  @ApiProperty({ type: [UserListRecordResponse] })
  items!: UserListRecordResponse[]

  @ApiProperty({ example: 42 })
  total!: number

  @ApiProperty({ example: 1 })
  page!: number

  @ApiProperty({ example: 10 })
  limit!: number

  @ApiProperty({ example: 5 })
  totalPages!: number
}

export class UserStatusResponse {
  @ApiProperty({ type: UserRecordResponse })
  user!: UserRecordResponse
}
