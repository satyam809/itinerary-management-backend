import { Body, Controller, Delete, Get, HttpCode, HttpException, HttpStatus, Param, ParseIntPipe, Post, Put, Res, UseGuards } from "@nestjs/common"
import { Response } from "express"
import { AuthUser } from "../auth/auth-user"
import { JwtAuthGuard } from "../auth/jwt-auth.guard"
import { CurrentUser } from "../common/decorators/current-user.decorator"
import { rateLimitHeaders, rateLimitMessage, RateLimitService } from "../common/rate-limit.service"
import { ItineraryService } from "./itinerary.service"

@Controller("itineraries")
@UseGuards(JwtAuthGuard)
export class ItineraryController {
  constructor(
    private readonly itineraries: ItineraryService,
    private readonly rateLimit: RateLimitService,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.itineraries.listForUser(user.id)
  }

  @Get(":id")
  getOne(@CurrentUser() user: AuthUser, @Param("id", ParseIntPipe) id: number) {
    return this.itineraries.getForUser(user.id, id)
  }

  @Put(":id")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.itineraries.updateForUser(user.id, id, body)
  }

  @Delete(":id")
  @HttpCode(204)
  delete(
    @CurrentUser() user: AuthUser,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.itineraries.deleteForUser(user.id, id)
  }

  @Post("generate")
  @HttpCode(200)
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
