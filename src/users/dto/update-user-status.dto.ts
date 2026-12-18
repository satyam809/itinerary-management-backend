import { ApiProperty } from "@nestjs/swagger"
import { IsBoolean } from "class-validator"

export class UpdateUserStatusDto {
  @ApiProperty({ description: "Whether the account should be enabled", example: false })
  @IsBoolean()
  isActive!: boolean
}
