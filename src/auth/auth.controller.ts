import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { AuthGuard } from "@nestjs/passport"
import { Request, Response } from "express"
import { CurrentUser } from "../common/decorators/current-user.decorator"
import { AuthUser } from "./auth-user"
import { AuthService } from "./auth.service"
import { LoginDto } from "./dto/login.dto"
import { RegisterDto } from "./dto/register.dto"
import { JwtAuthGuard } from "./jwt-auth.guard"

type GoogleRequest = Request & { user?: { id: string; email: string } }

@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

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

  @Get("google")
  @UseGuards(AuthGuard("google"))
  google() {
    return
  }

  @Get("google/callback")
  @UseGuards(AuthGuard("google"))
  googleCallback(@Req() req: GoogleRequest, @Res() res: Response) {
    const frontend = this.config.get<string>("FRONTEND_URL") || "http://localhost:3000"
    if (!req.user) {
      this.sendBrowserRedirect(res, `${frontend}/login?error=google`)
      return
    }

    const token = this.authService.signToken(req.user)
    const url = new URL("/auth/callback", frontend)
    url.searchParams.set("token", token)
    this.sendBrowserRedirect(res, url.toString())
  }

  /**
   * Returns HTML instead of a 302 so the Next.js OAuth proxy can hand the
   * browser a page that continues to the frontend with the token.
   */
  private sendBrowserRedirect(res: Response, url: string) {
    const target = JSON.stringify(url)
    res
      .status(200)
      .type("html")
      .send(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Signing in…</title></head><body><p>Signing you in…</p><script>location.replace(${target})</script></body></html>`,
      )
  }
}
