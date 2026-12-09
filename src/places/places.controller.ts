import { Controller, Get, Query, UseGuards } from "@nestjs/common"
import {
  ApiBadGatewayResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger"
import { JwtAuthGuard } from "../auth/jwt-auth.guard"
import { ErrorResponse, PlaceSuggestionResponse } from "../common/swagger/api.models"
import { PlacesService } from "./places.service"

@Controller("places")
@UseGuards(JwtAuthGuard)
@ApiTags("Places")
@ApiBearerAuth("bearer")
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  @Get("search")
  @ApiOperation({ summary: "Search for place suggestions" })
  @ApiQuery({ name: "q", required: false, description: "Place name or address (processed up to 200 characters)", example: "Kyoto, Japan" })
  @ApiOkResponse({ type: PlaceSuggestionResponse, isArray: true, description: "Up to six matching places; empty when q is blank" })
  @ApiUnauthorizedResponse({ description: "Bearer token is missing, invalid, or expired", type: ErrorResponse })
  @ApiBadGatewayResponse({ description: "Place search provider is unavailable", type: ErrorResponse })
  search(@Query("q") q = "") {
    return this.places.search(q)
  }
}
