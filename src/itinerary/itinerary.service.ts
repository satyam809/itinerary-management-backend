import { BadRequestException, HttpException, HttpStatus, Injectable, Logger, NotFoundException } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository } from "typeorm"
import { AuthUser } from "../auth/auth-user"
import { Itinerary } from "../entities/itinerary.entity"
import { User } from "../entities/user.entity"
import { BUDGETS, DESTINATION_TYPES, isAllowedOption, TRAVEL_STYLES } from "./itinerary.options"
import { buildItineraryPrompt, normalizeGeneratedItinerary } from "./itinerary.prompt"

export class ItineraryValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ItineraryValidationError"
  }
}

type SaveItineraryInput = {
  email: string
  name?: string | null
  image?: string | null
  destination: string
  days: number
  destinationType: string
  travelStyle: string
  budget: string
  startingLocation: string
  content: string
}

type GenerateBody = {
  destination: string
  startingLocation: string
  numberOfDays: number
  destinationType: string
  travelStyle: string
  budget: string
}

const REQUIRED_FIELDS =
  "`destination`, `numberOfDays` (1-30), `destinationType`, `travelStyle`, `budget`, and `startingLocation` are required"

@Injectable()
export class ItineraryService {
  private readonly logger = new Logger(ItineraryService.name)

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Itinerary) private readonly itineraries: Repository<Itinerary>,
    private readonly config: ConfigService,
  ) {}

  parseGenerateBody(body: Record<string, unknown>): GenerateBody {
    const destination = typeof body.destination === "string" ? body.destination.trim() : ""
    const startingLocation = typeof body.startingLocation === "string" ? body.startingLocation.trim() : ""
    const numberOfDays = Number(body.numberOfDays)
    const destinationType = body.destinationType
    const travelStyle = body.travelStyle
    const budget = body.budget

    if (
      !destination ||
      !startingLocation ||
      !Number.isInteger(numberOfDays) ||
      numberOfDays < 1 ||
      numberOfDays > 30 ||
      !isAllowedOption(DESTINATION_TYPES, destinationType) ||
      !isAllowedOption(TRAVEL_STYLES, travelStyle) ||
      !isAllowedOption(BUDGETS, budget)
    ) {
      throw new BadRequestException(REQUIRED_FIELDS)
    }

    return {
      destination,
      startingLocation,
      numberOfDays,
      destinationType,
      travelStyle,
      budget,
    }
  }

  async generate(input: GenerateBody, user: AuthUser) {
    const prompt = buildItineraryPrompt(input)
    const ollamaUrl = this.config.get<string>("OLLAMA_URL") || "https://ollama.com/api/generate"
    const ollamaModel = this.config.get<string>("OLLAMA_MODEL") || "gpt-oss:120b"
    const headers: Record<string, string> = { "Content-Type": "application/json" }
    const apiKey = this.config.get<string>("OLLAMA_API_KEY")
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`
    }

    let res: Response
    try {
      res = await fetch(ollamaUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ model: ollamaModel, prompt, stream: false, format: "json" }),
      })
    } catch (fetchErr) {
      this.logger.error("Network error contacting Ollama", fetchErr instanceof Error ? fetchErr.stack : String(fetchErr))
      throw new HttpException(
        { error: "Network error when contacting Ollama service", detail: String(fetchErr) },
        HttpStatus.BAD_GATEWAY,
      )
    }

    let textBody: string | null = null
    let data: unknown = null
    try {
      textBody = await res.clone().text()
      try {
        data = JSON.parse(textBody)
      } catch {
        data = null
      }
    } catch (error) {
      this.logger.error("Failed reading Ollama response body", error instanceof Error ? error.stack : String(error))
    }

    if (!res.ok) {
      const headersObj = Object.fromEntries(res.headers.entries())
      const result: Record<string, unknown> = {
        error: "Ollama service returned non-OK status",
        status: res.status,
        headers: headersObj,
        body: textBody,
      }
      if (res.status === 401) {
        result.hint =
          "401 Unauthorized — check OLLAMA_API_KEY and OLLAMA_URL; cloud endpoints typically require a bearer API key."
      }
      throw new HttpException(result, HttpStatus.BAD_GATEWAY)
    }

    const extracted = this.extractText(data)
    if (!extracted && textBody) {
      return this.persistGeneratedItinerary(textBody, textBody, input, user)
    }
    if (!extracted) {
      throw new HttpException(
        {
          error: "Invalid response from Ollama service",
          status: res.status,
          headers: Object.fromEntries(res.headers.entries()),
          body: textBody,
          raw: data,
        },
        HttpStatus.BAD_GATEWAY,
      )
    }

    return this.persistGeneratedItinerary(extracted, data, input, user)
  }

  async listForUser(userId: string) {
    return this.itineraries.find({
      where: { userId },
      order: { createdAt: "DESC" },
    })
  }

  async getForUser(userId: string, id: number) {
    if (!Number.isInteger(id) || id < 1) {
      throw new NotFoundException("Itinerary not found")
    }

    const itinerary = await this.itineraries.findOne({
      where: { id, userId },
    })
    if (!itinerary) {
      throw new NotFoundException("Itinerary not found")
    }
    return itinerary
  }

  async updateForUser(userId: string, id: number, body: Record<string, unknown>) {
    const itinerary = await this.getForUser(userId, id)
    const input = this.parseGenerateBody(body)

    itinerary.destination = input.destination
    itinerary.days = input.numberOfDays
    itinerary.destinationType = input.destinationType
    itinerary.travelStyle = input.travelStyle
    itinerary.budget = input.budget
    itinerary.startingLocation = input.startingLocation
    if (typeof body.content === "string" && body.content.trim()) {
      itinerary.content = body.content.trim()
    }

    return this.itineraries.save(itinerary)
  }

  async deleteForUser(userId: string, id: number) {
    const itinerary = await this.getForUser(userId, id)
    await this.itineraries.remove(itinerary)
  }

  private async persistGeneratedItinerary(
    text: string,
    raw: unknown,
    input: GenerateBody,
    user: AuthUser,
  ) {
    try {
      const content = normalizeGeneratedItinerary(text)
      const itinerary = await this.saveItinerary({
        email: user.email,
        name: user.name,
        image: user.image,
        destination: input.destination,
        days: input.numberOfDays,
        destinationType: input.destinationType,
        travelStyle: input.travelStyle,
        budget: input.budget,
        startingLocation: input.startingLocation,
        content,
      })

      return {
        text: content,
        raw,
        itinerary: {
          id: itinerary.id,
          destination: itinerary.destination,
          days: itinerary.days,
          destinationType: itinerary.destinationType,
          travelStyle: itinerary.travelStyle,
          budget: itinerary.budget,
          startingLocation: itinerary.startingLocation,
        },
      }
    } catch (error) {
      if (error instanceof ItineraryValidationError) {
        throw new BadRequestException(error.message)
      }
      this.logger.error("Failed to save itinerary", error instanceof Error ? error.stack : String(error))
      throw new HttpException(
        { error: "Itinerary was generated but could not be saved" },
        HttpStatus.INTERNAL_SERVER_ERROR,
      )
    }
  }

  private extractText(data: unknown): string | null {
    if (data == null || typeof data !== "object" && typeof data !== "string") {
      return null
    }
    if (typeof data === "string") return data

    const record = data as Record<string, unknown>
    if (typeof record.output === "string") return record.output
    if (typeof record.text === "string") return record.text
    if (typeof record.response === "string") return record.response
    if (Array.isArray(record.results) && record.results.length) {
      return record.results
        .map((item) => {
          if (item && typeof item === "object") {
            const row = item as Record<string, unknown>
            return (row.text ?? row.content ?? String(item)) as string
          }
          return String(item)
        })
        .join("\n")
    }
    if (Array.isArray(record.responses) && record.responses.length) {
      return record.responses
        .map((item) => {
          if (item && typeof item === "object") {
            const row = item as Record<string, unknown>
            return (row.content ?? row.text ?? String(item)) as string
          }
          return String(item)
        })
        .join("\n")
    }
    return null
  }

  private async saveItinerary(input: SaveItineraryInput) {
    const email = this.requireText(input.email, "Email", 255).toLowerCase()
    const destination = this.requireText(input.destination, "Destination", 255)
    const startingLocation = this.requireText(input.startingLocation, "Starting location", 255)
    const destinationType = this.requireOption(input.destinationType, DESTINATION_TYPES, "Destination type")
    const travelStyle = this.requireOption(input.travelStyle, TRAVEL_STYLES, "Travel style")
    const budget = this.requireOption(input.budget, BUDGETS, "Budget")
    const content = input.content.trim()
    const days = Number(input.days)
    const name = input.name?.trim() ? input.name.trim().slice(0, 255) : null
    const image = input.image?.trim() ? input.image.trim().slice(0, 512) : null

    if (!content) {
      throw new ItineraryValidationError("Itinerary content is required")
    }
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      throw new ItineraryValidationError("Days must be a whole number between 1 and 30")
    }

    const existing = await this.users.findOne({ where: { email } })
    const user = existing
      ? await this.users.save(this.users.merge(existing, { name, image }))
      : await this.users.save(this.users.create({ email, name, image }))

    return this.itineraries.save(
      this.itineraries.create({
        userId: user.id,
        destination,
        days,
        destinationType,
        travelStyle,
        budget,
        startingLocation,
        content,
      }),
    )
  }

  private requireText(value: string, label: string, maxLength: number) {
    const trimmed = value.trim()
    if (!trimmed) {
      throw new ItineraryValidationError(`${label} is required`)
    }
    if (trimmed.length > maxLength) {
      throw new ItineraryValidationError(`${label} must be ${maxLength} characters or fewer`)
    }
    return trimmed
  }

  private requireOption(value: string, options: readonly { value: string; label: string }[], label: string) {
    if (!isAllowedOption(options, value)) {
      throw new ItineraryValidationError(`${label} is not supported`)
    }
    return value
  }
}
