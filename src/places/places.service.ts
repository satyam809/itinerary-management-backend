import { BadGatewayException, Injectable, Logger } from "@nestjs/common"

export type PlaceSuggestion = {
  place_id?: number
  display_name: string
  lat: string
  lon: string
}

@Injectable()
export class PlacesService {
  private readonly logger = new Logger(PlacesService.name)

  async search(query: string): Promise<PlaceSuggestion[]> {
    const q = query.trim()
    if (!q) return []

    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q.slice(0, 200))}&addressdetails=1&limit=6`
    let response: Response
    try {
      response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": "ItineraryCreation/1.0 (local development)",
        },
      })
    } catch (error) {
      this.logger.error("Nominatim request failed", error instanceof Error ? error.stack : String(error))
      throw new BadGatewayException("Place search is unavailable")
    }

    if (!response.ok) {
      throw new BadGatewayException("Place search is unavailable")
    }

    const data = (await response.json()) as Array<Record<string, unknown>>
    return (data || []).map((item) => ({
      place_id: typeof item.place_id === "number" ? item.place_id : undefined,
      display_name: String(item.display_name ?? ""),
      lat: String(item.lat ?? ""),
      lon: String(item.lon ?? ""),
    }))
  }
}
