import { Controller, Get, Query, UseGuards } from "@nestjs/common"
import { JwtAuthGuard } from "../auth/jwt-auth.guard"
import { PhotosService } from "./photos.service"

@Controller("photos")
@UseGuards(JwtAuthGuard)
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Get("search")
  search(@Query("query") query = "") {
    return this.photos.search(query)
  }
}
