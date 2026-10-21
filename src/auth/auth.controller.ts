import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common"
import { CurrentUser } from "../common/decorators/current-user.decorator"
import { AuthUser } from "./auth-user"
import { AuthService } from "./auth.service"
import { LoginDto } from "./dto/login.dto"
import { RegisterDto } from "./dto/register.dto"
import { JwtAuthGuard } from "./jwt-auth.guard"

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("register")
  @HttpCode(200)
  register(@Body() body: RegisterDto) {
    return this.authService.register(body)
  }

  @Post("login")
  @HttpCode(200)
  login(@Body() body: LoginDto) {
    return this.authService.login(body)
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return { user }
  }
}
