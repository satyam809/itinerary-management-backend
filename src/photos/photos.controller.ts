import { Controller, Get, Query, UseGuards } from "@nestjs/common"
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger"
import { JwtAuthGuard } from "../auth/jwt-auth.guard"
import { ErrorResponse, PhotoSearchResponse } from "../common/swagger/api.models"
import { PhotosService } from "./photos.service"

@Controller("photos")
@UseGuards(JwtAuthGuard)
@ApiTags("Photos")
@ApiBearerAuth("bearer")
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Get("search")
  @ApiOperation({ summary: "Search for an optional trip photo" })
  @ApiQuery({ name: "query", required: false, description: "Photo search terms (processed up to 200 characters)", example: "Kyoto temples" })
  @ApiOkResponse({ type: PhotoSearchResponse, description: "A small Unsplash image URL, or null when unavailable" })
  @ApiUnauthorizedResponse({ description: "Bearer token is missing, invalid, or expired", type: ErrorResponse })
  search(@Query("query") query = "") {
    return this.photos.search(query)
  }
}
