import { Injectable, Logger } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"

@Injectable()
export class PhotosService {
  private readonly logger = new Logger(PhotosService.name)

  constructor(private readonly config: ConfigService) {}

  async search(query: string): Promise<{ url: string | null }> {
    const accessKey = this.config.get<string>("UNSPLASH_ACCESS_KEY")
    const q = query.trim()
    if (!accessKey || !q) return { url: null }

    try {
      const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q.slice(0, 200))}&per_page=1`
      const response = await fetch(url, {
        headers: { Authorization: `Client-ID ${accessKey}` },
      })
      if (!response.ok) return { url: null }
      const data = (await response.json()) as {
        results?: Array<{ urls?: { small?: string } }>
      }
      return { url: data.results?.[0]?.urls?.small ?? null }
    } catch (error) {
      this.logger.warn(`Unsplash search failed: ${error instanceof Error ? error.message : String(error)}`)
      return { url: null }
    }
  }
}
