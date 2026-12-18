import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"
import { Itinerary } from "../entities/itinerary.entity"
import { ItineraryShare } from "../entities/itinerary-share.entity"
import { User } from "../entities/user.entity"
import { UsersController } from "./users.controller"
import { UsersService } from "./users.service"
import { SuperAdminGuard } from "./super-admin.guard"

@Module({
  imports: [TypeOrmModule.forFeature([User, Itinerary, ItineraryShare])],
  controllers: [UsersController],
  providers: [UsersService, SuperAdminGuard],
})
export class UsersModule {}
