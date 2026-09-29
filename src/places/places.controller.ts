import { Controller, Get, Query, UseGuards } from "@nestjs/common"
import { JwtAuthGuard } from "../auth/jwt-auth.guard"
import { PlacesService } from "./places.service"

@Controller("places")
@UseGuards(JwtAuthGuard)
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  @Get("search")
  search(@Query("q") q = "") {
    return this.places.search(q)
  }
}
