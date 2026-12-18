import { Body, Controller, Get, Param, Patch, UseGuards } from "@nestjs/common"
import {
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger"
import { JwtAuthGuard } from "../auth/jwt-auth.guard"
import { AuthUser } from "../auth/auth-user"
import { CurrentUser } from "../common/decorators/current-user.decorator"
import { ErrorResponse, UserStatusResponse, UsersResponse } from "../common/swagger/api.models"
import { UpdateUserStatusDto } from "./dto/update-user-status.dto"
import { SuperAdminGuard } from "./super-admin.guard"
import { UsersService } from "./users.service"

@Controller("users")
@ApiTags("Users")
@ApiBearerAuth("bearer")
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: "List all user accounts (Super Admin only)" })
  @ApiOkResponse({ type: UsersResponse })
  @ApiUnauthorizedResponse({ description: "Sign in to continue", type: ErrorResponse })
  @ApiForbiddenResponse({ description: "Only Super Admins may access user management", type: ErrorResponse })
  list(@CurrentUser() currentUser: AuthUser) {
    return this.users.list(currentUser.id)
  }

  @Patch(":id/status")
  @ApiOperation({ summary: "Enable or disable a user account (Super Admin only)" })
  @ApiBody({ type: UpdateUserStatusDto })
  @ApiOkResponse({ type: UserStatusResponse })
  @ApiUnauthorizedResponse({ description: "Sign in to continue", type: ErrorResponse })
  @ApiForbiddenResponse({ description: "Only Super Admins may access user management", type: ErrorResponse })
  @ApiNotFoundResponse({ description: "User not found", type: ErrorResponse })
  setStatus(
    @Param("id") id: string,
    @Body() body: UpdateUserStatusDto,
    @CurrentUser() currentUser: AuthUser,
  ) {
    return this.users.setStatus(id, body.isActive, currentUser)
  }
}
