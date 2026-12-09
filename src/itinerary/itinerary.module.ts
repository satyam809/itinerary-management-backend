import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"
import { RateLimitService } from "../common/rate-limit.service"
import { Itinerary } from "../entities/itinerary.entity"
import { ItineraryShare } from "../entities/itinerary-share.entity"
import { User } from "../entities/user.entity"
import { ItineraryController } from "./itinerary.controller"
import { ItineraryService } from "./itinerary.service"

@Module({
  imports: [TypeOrmModule.forFeature([User, Itinerary, ItineraryShare])],
  controllers: [ItineraryController],
  providers: [ItineraryService, RateLimitService],
})
export class ItineraryModule {}
