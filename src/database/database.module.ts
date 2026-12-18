import { Module } from "@nestjs/common"
import { ConfigModule, ConfigService } from "@nestjs/config"
import { TypeOrmModule } from "@nestjs/typeorm"
import { Itinerary } from "../entities/itinerary.entity"
import { ItineraryShare } from "../entities/itinerary-share.entity"
import { User } from "../entities/user.entity"
import { parseDatabaseUrl } from "./database-url"
import { AddUserActiveStatus1797700000000 } from "./migrations/1797700000000-AddUserActiveStatus"
import { AddUserRole1796817600000 } from "./migrations/1796817600000-AddUserRole"
import { CreateItineraryShares1796628600000 } from "./migrations/1796628600000-CreateItineraryShares"

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const databaseUrl = config.get<string>("DATABASE_URL")
        if (!databaseUrl) {
          throw new Error("DATABASE_URL is required")
        }

        const connection = parseDatabaseUrl(databaseUrl)
        return {
          type: "mysql" as const,
          ...connection,
          entities: [User, Itinerary, ItineraryShare],
          migrations: [
            CreateItineraryShares1796628600000,
            AddUserRole1796817600000,
            AddUserActiveStatus1797700000000,
          ],
          migrationsRun: true,
          synchronize: config.get<string>("TYPEORM_SYNC") === "true",
          logging: config.get<string>("TYPEORM_LOGGING") === "true",
        }
      },
    }),
  ],
})
export class DatabaseModule {}
