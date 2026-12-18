import { Body, Controller, Get, Param, Patch, Query, UseGuards } from "@nestjs/common"
import {
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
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
  @ApiOperation({ summary: "Search, sort, and paginate user accounts (Super Admin only)" })
  @ApiQuery({ name: "page", required: false, type: Number, example: 1 })
  @ApiQuery({ name: "limit", required: false, type: Number, example: 10, description: "Maximum 100" })
  @ApiQuery({ name: "sortBy", required: false, enum: ["name", "email", "createdAt"] })
  @ApiQuery({ name: "sortDirection", required: false, enum: ["asc", "desc"] })
  @ApiQuery({ name: "search", required: false, type: String, description: "Search name and email" })
  @ApiOkResponse({ type: UsersResponse })
  @ApiUnauthorizedResponse({ description: "Sign in to continue", type: ErrorResponse })
  @ApiForbiddenResponse({ description: "Only Super Admins may access user management", type: ErrorResponse })
  list(
    @CurrentUser() currentUser: AuthUser,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("sortBy") sortBy?: string,
    @Query("sortDirection") sortDirection?: string,
    @Query("search") search?: string,
  ) {
    return this.users.list(currentUser.id, { page, limit, sortBy, sortDirection, search })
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
