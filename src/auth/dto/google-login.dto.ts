import { ApiProperty } from "@nestjs/swagger"
import { IsString, MaxLength, MinLength } from "class-validator"

export class GoogleLoginDto {
  @ApiProperty({
    description: "Google Identity Services ID credential",
    example: "eyJhbGciOiJSUzI1NiIs...",
    maxLength: 4096,
    minLength: 1,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  credential!: string
}
