import "reflect-metadata"
import { DataSource } from "typeorm"
import { createId } from "@paralleldrive/cuid2"
import { Itinerary } from "../entities/itinerary.entity"
import { ItineraryShare } from "../entities/itinerary-share.entity"
import { User } from "../entities/user.entity"
import { parseDatabaseUrl } from "./database-url"

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required")
  }

  const dataSource = new DataSource({
    type: "mysql",
    ...parseDatabaseUrl(databaseUrl),
    entities: [User, Itinerary, ItineraryShare],
    synchronize: false,
  })

  await dataSource.initialize()
  const users = dataSource.getRepository(User)
  const itineraries = dataSource.getRepository(Itinerary)

  let user = await users.findOne({ where: { email: "demo@example.com" } })
  if (!user) {
    user = await users.save(
      users.create({
        id: createId(),
        name: "Demo Traveler",
        email: "demo@example.com",
        image: null,
      }),
    )
  }

  const existingCount = await itineraries.count({ where: { userId: user.id } })
  if (existingCount === 0) {
    await itineraries.save([
      itineraries.create({
        userId: user.id,
        destination: "Paris, France",
        days: 5,
        destinationType: "city",
        travelStyle: "cultural",
        budget: "mid-range",
        startingLocation: "London, United Kingdom",
        content: `# 5-Day Cultural Trip to Paris

## Day 1
**Morning:** Louvre Museum
**Afternoon:** Seine river walk
**Evening:** Dinner in Le Marais
**Night:** Eiffel Tower lights

## Day 2
**Morning:** Musée d'Orsay
**Afternoon:** Latin Quarter
**Evening:** Café culture near Saint-Germain
**Night:** Seine cruise

## Tips
- Buy museum passes in advance
- Wear comfortable walking shoes
`,
      }),
      itineraries.create({
        userId: user.id,
        destination: "Bali, Indonesia",
        days: 7,
        destinationType: "island",
        travelStyle: "relaxation",
        budget: "mid-range",
        startingLocation: "Singapore",
        content: `# 7-Day Relaxation Trip to Bali

## Day 1
**Morning:** Arrival and check-in in Ubud
**Afternoon:** Spa and rice terrace stroll
**Evening:** Balinese dinner
**Night:** Early rest

## Day 2
**Morning:** Yoga session
**Afternoon:** Tirta Empul temple visit
**Evening:** Sunset at a quiet café
**Night:** Hotel pool time

## Tips
- Book spa treatments ahead in peak season
- Stay hydrated in the tropical climate
`,
      }),
      itineraries.create({
        userId: user.id,
        destination: "Tokyo, Japan",
        days: 4,
        destinationType: "city",
        travelStyle: "adventure",
        budget: "budget",
        startingLocation: "Osaka, Japan",
        content: `# 4-Day Adventure Trip to Tokyo

## Day 1
**Morning:** Shibuya scramble and city walk
**Afternoon:** Meiji Shrine
**Evening:** Shinjuku street food
**Night:** Observation deck views

## Day 2
**Morning:** TeamLab or interactive exhibit
**Afternoon:** Akihabara exploration
**Evening:** Ramen crawl in Ikebukuro
**Night:** Night markets

## Tips
- Get an IC transit card on day one
- Learn a few basic Japanese phrases
`,
      }),
    ])
  }

  console.log("Seed complete:")
  console.log(`  User: ${user.email} (${user.id})`)
  console.log(`  Itineraries: ${await itineraries.count({ where: { userId: user.id } })}`)

  await dataSource.destroy()
}

main().catch((error) => {
  console.error("Seed failed:", error)
  process.exit(1)
})
