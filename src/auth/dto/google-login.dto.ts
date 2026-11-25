import { IsString, MaxLength, MinLength } from "class-validator"

export class GoogleLoginDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  credential!: string
}
