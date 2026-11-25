import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common"
import { CurrentUser } from "../common/decorators/current-user.decorator"
import { AuthUser } from "./auth-user"
import { AuthService } from "./auth.service"
import { GoogleLoginDto } from "./dto/google-login.dto"
import { JwtAuthGuard } from "./jwt-auth.guard"

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("google")
  @HttpCode(200)
  googleLogin(@Body() body: GoogleLoginDto) {
    return this.authService.googleLogin(body)
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return { user }
  }
}
