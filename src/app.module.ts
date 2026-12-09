import { Module } from "@nestjs/common"
import { ConfigModule } from "@nestjs/config"
import { geminiConfig } from "./config/gemini.config"
import { AuthModule } from "./auth/auth.module"
import { DatabaseModule } from "./database/database.module"
import { ItineraryModule } from "./itinerary/itinerary.module"
import { PhotosModule } from "./photos/photos.module"
import { PlacesModule } from "./places/places.module"
import { UsersModule } from "./users/users.module"

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [geminiConfig] }),
    DatabaseModule,
    AuthModule,
    ItineraryModule,
    PlacesModule,
    PhotosModule,
    UsersModule,
  ],
})
export class AppModule {}
