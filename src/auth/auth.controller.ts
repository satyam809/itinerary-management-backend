import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common"
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger"
import { CurrentUser } from "../common/decorators/current-user.decorator"
import { ErrorResponse, CurrentUserResponse, GoogleLoginResponse } from "../common/swagger/api.models"
import { AuthUser } from "./auth-user"
import { AuthService } from "./auth.service"
import { GoogleLoginDto } from "./dto/google-login.dto"
import { JwtAuthGuard } from "./jwt-auth.guard"

@Controller("auth")
@ApiTags("Authentication")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("google")
  @HttpCode(200)
  @ApiOperation({ summary: "Sign in with a Google ID credential" })
  @ApiBody({ type: GoogleLoginDto })
  @ApiOkResponse({ description: "JWT and public user profile", type: GoogleLoginResponse })
  @ApiBadRequestResponse({ description: "Credential is missing or malformed", type: ErrorResponse })
  @ApiUnauthorizedResponse({ description: "Google credential is invalid or its email is unverified", type: ErrorResponse })
  @ApiForbiddenResponse({ description: "The account has been disabled", type: ErrorResponse })
  @ApiInternalServerErrorResponse({ description: "Google sign-in is not configured", type: ErrorResponse })
  googleLogin(@Body() body: GoogleLoginDto) {
    return this.authService.googleLogin(body)
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: "Get the signed-in user's profile" })
  @ApiOkResponse({ type: CurrentUserResponse })
  @ApiUnauthorizedResponse({ description: "Bearer token is missing, invalid, or expired", type: ErrorResponse })
  @ApiInternalServerErrorResponse({ description: "User profile could not be loaded", type: ErrorResponse })
  me(@CurrentUser() user: AuthUser) {
    return { user }
  }
}
