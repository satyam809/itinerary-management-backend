import { Body, Controller, Delete, Get, HttpCode, HttpException, HttpStatus, Param, ParseIntPipe, Post, Put, Query, Res, UseGuards } from "@nestjs/common"
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger"
import { Response } from "express"
import { AuthUser } from "../auth/auth-user"
import { JwtAuthGuard } from "../auth/jwt-auth.guard"
import { CurrentUser } from "../common/decorators/current-user.decorator"
import { rateLimitHeaders, rateLimitMessage, RateLimitService } from "../common/rate-limit.service"
import {
  ErrorResponse,
  DashboardStatsResponse,
  GenerateItineraryRequest,
  GenerateItineraryResponse,
  ItineraryResponse,
  UpdateItineraryRequest,
} from "../common/swagger/api.models"
import { ItineraryService } from "./itinerary.service"

@Controller("itineraries")
@UseGuards(JwtAuthGuard)
@ApiTags("Itineraries")
@ApiBearerAuth("bearer")
export class ItineraryController {
  constructor(
    private readonly itineraries: ItineraryService,
    private readonly rateLimit: RateLimitService,
  ) {}

  @Get("stats")
  @ApiOperation({ summary: "Get dashboard statistics scoped to the signed-in user's role" })
  @ApiOkResponse({ type: DashboardStatsResponse })
  @ApiUnauthorizedResponse({ description: "****** is missing, invalid, or expired", type: ErrorResponse })
  getDashboardStats(@CurrentUser() user: AuthUser) {
    return this.itineraries.getDashboardStats(user)
  }

  @Get()
  @ApiOperation({ summary: "List itineraries available to the signed-in user" })
  @ApiOkResponse({ description: "Paginated itineraries" })
  @ApiUnauthorizedResponse({ description: "Bearer token is missing, invalid, or expired", type: ErrorResponse })
  @ApiInternalServerErrorResponse({ description: "Itineraries could not be loaded", type: ErrorResponse })
  list(
    @CurrentUser() user: AuthUser,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("sortBy") sortBy?: string,
    @Query("sortDirection") sortDirection?: string,
  ) {
    return this.itineraries.listForUser(user, { page, limit, sortBy, sortDirection })
  }

  @Get(":id/shares")
  @ApiOperation({ summary: "List collaborators for an itinerary owned by the signed-in user" })
  listShares(@CurrentUser() user: AuthUser, @Param("id", ParseIntPipe) id: number) {
    return this.itineraries.listShares(user.id, id)
  }

  @Post(":id/shares")
  @ApiOperation({ summary: "Share an itinerary with an existing user by email" })
  shareWithUser(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.itineraries.shareWithUser(user.id, id, body ?? {})
  }

  @Put(":id/shares/:userId")
  @ApiOperation({ summary: "Change a collaborator's permission" })
  updateShare(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIntPipe) id: number,
    @Param("userId") userId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.itineraries.updateShare(user.id, id, userId, body?.role)
  }

  @Delete(":id/shares/:userId")
  @HttpCode(204)
  @ApiOperation({ summary: "Revoke a collaborator's access" })
  async revokeShare(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIntPipe) id: number,
    @Param("userId") userId: string,
  ) {
    await this.itineraries.revokeShare(user.id, id, userId)
  }

  @Get(":id")
  @ApiOperation({ summary: "Get an itinerary available to the signed-in user" })
  @ApiParam({ name: "id", type: Number, description: "Positive itinerary ID", example: 42 })
  @ApiOkResponse({ type: ItineraryResponse })
  @ApiBadRequestResponse({ description: "ID must be an integer", type: ErrorResponse })
  @ApiUnauthorizedResponse({ description: "Bearer token is missing, invalid, or expired", type: ErrorResponse })
  @ApiNotFoundResponse({ description: "Itinerary does not exist for this user", type: ErrorResponse })
  @ApiInternalServerErrorResponse({ description: "Itinerary could not be loaded", type: ErrorResponse })
  getOne(@CurrentUser() user: AuthUser, @Param("id", ParseIntPipe) id: number) {
    return this.itineraries.getForUser(user, id)
  }

  @Put(":id")
  @ApiOperation({ summary: "Replace an itinerary's trip details" })
  @ApiParam({ name: "id", type: Number, description: "Positive itinerary ID", example: 42 })
  @ApiBody({ type: UpdateItineraryRequest })
  @ApiOkResponse({ type: ItineraryResponse })
  @ApiBadRequestResponse({ description: "ID or required trip details are invalid", type: ErrorResponse })
  @ApiUnauthorizedResponse({ description: "Bearer token is missing, invalid, or expired", type: ErrorResponse })
  @ApiNotFoundResponse({ description: "Itinerary does not exist for this user", type: ErrorResponse })
  @ApiInternalServerErrorResponse({ description: "Itinerary could not be updated", type: ErrorResponse })
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.itineraries.updateForUser(user.id, id, body)
  }

  @Delete(":id")
  @HttpCode(204)
  @ApiOperation({ summary: "Delete one of the signed-in user's itineraries" })
  @ApiParam({ name: "id", type: Number, description: "Positive itinerary ID", example: 42 })
  @ApiResponse({ status: 204, description: "Itinerary deleted; no response body" })
  @ApiBadRequestResponse({ description: "ID must be an integer", type: ErrorResponse })
  @ApiUnauthorizedResponse({ description: "Bearer token is missing, invalid, or expired", type: ErrorResponse })
  @ApiNotFoundResponse({ description: "Itinerary does not exist for this user", type: ErrorResponse })
  @ApiInternalServerErrorResponse({ description: "Itinerary could not be deleted", type: ErrorResponse })
  delete(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.itineraries.deleteForUser(user.id, id)
  }

  @Post("generate")
  @HttpCode(200)
  @ApiOperation({ summary: "Generate and save an itinerary" })
  @ApiBody({ type: GenerateItineraryRequest })
  @ApiOkResponse({ type: GenerateItineraryResponse })
  @ApiForbiddenResponse({ description: "The signed-in user has reached the configured itinerary limit", type: ErrorResponse })
  @ApiBadRequestResponse({ description: "Required trip details are invalid", type: ErrorResponse })
  @ApiUnauthorizedResponse({ description: "Bearer token is missing, invalid, or expired", type: ErrorResponse })
  @ApiTooManyRequestsResponse({
    description: "Generation rate limit exceeded (100 requests per minute)",
    type: ErrorResponse,
    headers: {
      "X-RateLimit-Limit": { description: "Maximum requests in the current window", schema: { type: "integer" } },
      "X-RateLimit-Remaining": { description: "Requests remaining in the current window", schema: { type: "integer" } },
      "X-RateLimit-Reset": { description: "Unix timestamp when the window resets", schema: { type: "integer" } },
      "Retry-After": { description: "Seconds until another request is allowed", schema: { type: "integer" } },
    },
  })
  @ApiBadGatewayResponse({ description: "Itinerary generation provider failed", type: ErrorResponse })
  @ApiServiceUnavailableResponse({ description: "Gemini is temporarily unavailable", type: ErrorResponse })
  @ApiResponse({ status: 500, description: "Generated itinerary could not be saved", type: ErrorResponse })
  async generate(
    @Body() body: Record<string, unknown>,
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const input = this.itineraries.parseGenerateBody(body ?? {})
    const quota = this.rateLimit.consume(`generate:${user.email.toLowerCase()}`)
    for (const [key, value] of Object.entries(rateLimitHeaders(quota))) {
      res.setHeader(key, value)
    }
    if (!quota.allowed) {
      throw new HttpException({ error: rateLimitMessage(quota) }, HttpStatus.TOO_MANY_REQUESTS)
    }
    return this.itineraries.generate(input, user)
  }
}
