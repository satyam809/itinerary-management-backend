import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common"
import { ConfigService, ConfigType } from "@nestjs/config"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository } from "typeorm"
import { AuthUser } from "../auth/auth-user"
import { geminiConfig } from "../config/gemini.config"
import { Itinerary } from "../entities/itinerary.entity"
import { ItineraryShare } from "../entities/itinerary-share.entity"
import { User } from "../entities/user.entity"
import { DEFAULT_MAX_ITINERARIES_PER_USER } from "../modules/itinerary/constants/itinerary.constants"
import { BUDGETS, DESTINATION_TYPES, isAllowedOption, TRAVEL_STYLES } from "./itinerary.options"
import { buildItineraryPrompt, normalizeGeneratedItinerary } from "./itinerary.prompt"

export class ItineraryValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ItineraryValidationError"
  }
}

type SaveItineraryInput = {
  userId: string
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

type ListItineraryItem = Omit<Itinerary, "user"> & {
  accessRole: "owner" | "edit" | "view"
  createdBy: { name: string | null; email: string } | null
}

const REQUIRED_FIELDS =
  "`destination`, `numberOfDays` (1-30), `destinationType`, `travelStyle`, `budget`, and `startingLocation` are required"

@Injectable()
export class ItineraryService {
  private readonly logger = new Logger(ItineraryService.name)
  private readonly maxItinerariesPerUser: number
  private readonly itineraryLimitMessage: string

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Itinerary) private readonly itineraries: Repository<Itinerary>,
    @InjectRepository(ItineraryShare) private readonly shares: Repository<ItineraryShare>,
    private readonly config: ConfigService,
    @Inject(geminiConfig.KEY) private readonly gemini: ConfigType<typeof geminiConfig>,
  ) {
    const configuredLimit = this.config.get<string>("MAX_ITINERARIES_PER_USER")
      ?? String(DEFAULT_MAX_ITINERARIES_PER_USER)
    const parsedLimit = Number(configuredLimit.trim())
    if (!/^\d+$/.test(configuredLimit.trim()) || !Number.isSafeInteger(parsedLimit)) {
      throw new Error("MAX_ITINERARIES_PER_USER must be a non-negative integer")
    }

    this.maxItinerariesPerUser = parsedLimit
    this.itineraryLimitMessage = `You can create a maximum of ${parsedLimit} itineraries.`
  }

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
    await this.assertCanCreateItinerary(user)
    const prompt = buildItineraryPrompt(input)
    const apiKey = this.config.get<string>("GEMINI_API_KEY")?.trim()
    if (!apiKey) {
      throw new InternalServerErrorException("Gemini API key is not configured")
    }

    let res: Response
    for (let attempt = 0; ; attempt += 1) {
      try {
        res = await fetch(this.gemini.apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        })
      } catch (fetchErr) {
        this.logger.error("Network error contacting Gemini", fetchErr instanceof Error ? fetchErr.stack : String(fetchErr))
        throw new HttpException(
          { error: "Network error when contacting Gemini service", detail: String(fetchErr) },
          HttpStatus.BAD_GATEWAY,
        )
      }

      if (res.status !== HttpStatus.SERVICE_UNAVAILABLE || attempt >= this.gemini.unavailableRetries) {
        break
      }

      await new Promise((resolve) => setTimeout(resolve, this.gemini.retryDelayMs * (attempt + 1)))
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
      this.logger.error("Failed reading Gemini response body", error instanceof Error ? error.stack : String(error))
    }

    if (!res.ok) {
      const headersObj = Object.fromEntries(res.headers.entries())
      const result: Record<string, unknown> = {
        error: res.status === HttpStatus.SERVICE_UNAVAILABLE
          ? "Gemini is temporarily unavailable. Please try again shortly."
          : "Gemini service returned non-OK status",
        status: res.status,
        headers: headersObj,
        body: textBody,
      }
      if (res.status === 401) {
        result.hint = "401 Unauthorized — check that GEMINI_API_KEY is valid and enabled for the Gemini API."
      }
      const status = res.status === HttpStatus.SERVICE_UNAVAILABLE
        ? HttpStatus.SERVICE_UNAVAILABLE
        : HttpStatus.BAD_GATEWAY
      throw new HttpException(result, status)
    }

    const extracted = this.extractText(data)
    if (!extracted) {
      throw new HttpException(
        {
          error: "Invalid response from Gemini service",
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

  async listForUser(
    user: AuthUser,
    options: {
      page?: string
      limit?: string
      sortBy?: string
      sortDirection?: string
    } = {},
  ) {
    const page = this.parsePositiveInteger(options.page, 1)
    const limit = Math.min(this.parsePositiveInteger(options.limit, 10), 100)
    const sortBy = [
      "destination",
      "days",
      "destinationType",
      "travelStyle",
      "budget",
      "startingLocation",
      "createdAt",
      "createdBy",
    ].includes(options.sortBy ?? "")
      ? options.sortBy!
      : "createdAt"
    const sortDirection = options.sortDirection === "asc" ? "asc" : "desc"

    let itineraries: ListItineraryItem[]

    if (user.role === "super_admin") {
      const found = await this.itineraries.find({
        relations: { user: true },
      })
      itineraries = found.map((itinerary) => ({
        ...this.withCreator(itinerary),
        accessRole: itinerary.userId === user.id ? "owner" as const : "view" as const,
      })) as ListItineraryItem[]
    } else {
      const [owned, shared] = await Promise.all([
        this.itineraries.find({
          where: { userId: user.id },
          relations: { user: true },
        }),
        this.shares.find({
          where: { userId: user.id },
          relations: { itinerary: { user: true } },
        }),
      ])

      itineraries = [
        ...owned.map((itinerary) => ({
          ...this.withCreator(itinerary),
          accessRole: "owner" as const,
        })),
        ...shared
          .filter((share) => share.itinerary)
          .map((share) => ({
            ...this.withCreator(share.itinerary),
            accessRole: share.role as "owner" | "edit" | "view",
          })),
      ] as ListItineraryItem[]
    }

    itineraries.sort((a, b) => this.compareItineraries(a, b, sortBy, sortDirection))

    const total = itineraries.length
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const safePage = Math.min(page, totalPages)
    const offset = (safePage - 1) * limit

    return {
      items: itineraries.slice(offset, offset + limit),
      total,
      page: safePage,
      limit,
      totalPages,
    }
  }

  async getDashboardStats(user: AuthUser) {
    const itineraryTodayQuery = this.itineraries
      .createQueryBuilder("itinerary")
      .where("itinerary.createdAt >= CURRENT_DATE()")
      .andWhere("itinerary.createdAt < CURRENT_DATE() + INTERVAL 1 DAY")
    const shareTodayQuery = this.shares
      .createQueryBuilder("share")
      .where("share.createdAt >= CURRENT_DATE()")
      .andWhere("share.createdAt < CURRENT_DATE() + INTERVAL 1 DAY")

    if (user.role === "super_admin") {
      const [totalItineraries, totalShares, totalUsers, itinerariesToday, sharesToday] =
        await Promise.all([
          this.itineraries.count(),
          this.shares.count(),
          this.users.count(),
          itineraryTodayQuery.getCount(),
          shareTodayQuery.getCount(),
        ])

      return { totalItineraries, totalShares, totalUsers, itinerariesToday, sharesToday }
    }

    const userSharesQuery = this.shares
      .createQueryBuilder("share")
      .innerJoin("share.itinerary", "itinerary")
      .where("(itinerary.userId = :userId OR share.userId = :userId)", { userId: user.id })
    const [ownedItineraries, receivedShares, itinerariesToday, shareStats] = await Promise.all([
      this.itineraries.count({ where: { userId: user.id } }),
      this.shares.count({ where: { userId: user.id } }),
      itineraryTodayQuery
        .andWhere("itinerary.userId = :userId", { userId: user.id })
        .getCount(),
      userSharesQuery
        .select("COUNT(*)", "totalShares")
        .addSelect(
          "SUM(CASE WHEN share.createdAt >= CURRENT_DATE() AND share.createdAt < CURRENT_DATE() + INTERVAL 1 DAY THEN 1 ELSE 0 END)",
          "sharesToday",
        )
        .addSelect(
          "COUNT(DISTINCT CASE WHEN itinerary.userId = :userId THEN share.userId ELSE itinerary.userId END)",
          "totalUsers",
        )
        .getRawOne<{ totalShares: string; sharesToday: string; totalUsers: string }>(),
    ])

    return {
      totalItineraries: ownedItineraries + receivedShares,
      totalShares: Number(shareStats?.totalShares ?? 0),
      totalUsers: Number(shareStats?.totalUsers ?? 0),
      itinerariesToday,
      sharesToday: Number(shareStats?.sharesToday ?? 0),
    }
  }

  async getForUser(user: AuthUser, id: number) {
    if (user.role === "super_admin") {
      if (!Number.isInteger(id) || id < 1) {
        throw new NotFoundException("Itinerary not found")
      }

      const itinerary = await this.itineraries.findOne({ where: { id } })
      if (!itinerary) {
        throw new NotFoundException("Itinerary not found")
      }
      return {
        ...itinerary,
        accessRole: itinerary.userId === user.id ? "owner" as const : "view" as const,
      }
    }

    const access = await this.getAccess(user.id, id)
    return { ...access.itinerary, accessRole: access.role }
  }

  private parsePositiveInteger(value: string | undefined, fallback: number) {
    if (!value || !/^\d+$/.test(value)) return fallback
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback
  }

  private compareItineraries(
    a: ListItineraryItem,
    b: ListItineraryItem,
    sortBy: string,
    sortDirection: "asc" | "desc",
  ) {
    let left: string | number
    let right: string | number

    if (sortBy === "createdBy") {
      left = (a.createdBy?.name || a.createdBy?.email || "").toLowerCase()
      right = (b.createdBy?.name || b.createdBy?.email || "").toLowerCase()
    } else if (sortBy === "createdAt") {
      left = new Date(a.createdAt).getTime()
      right = new Date(b.createdAt).getTime()
    } else {
      const valuesA = a as unknown as Record<string, unknown>
      const valuesB = b as unknown as Record<string, unknown>
      const valueA = valuesA[sortBy]
      const valueB = valuesB[sortBy]
      left = typeof valueA === "string" ? valueA.toLowerCase() : Number(valueA) || 0
      right = typeof valueB === "string" ? valueB.toLowerCase() : Number(valueB) || 0
    }

    const comparison = left < right ? -1 : left > right ? 1 : 0
    return sortDirection === "asc" ? comparison : -comparison
  }

  private withCreator<T extends Itinerary>(itinerary: T) {
    const { user, ...data } = itinerary
    return {
      ...data,
      createdBy: user ? { name: user.name, email: user.email } : null,
    }
  }

  async listShares(ownerId: string, itineraryId: number) {
    await this.getOwnedItinerary(ownerId, itineraryId)
    const shares = await this.shares.find({
      where: { itineraryId },
      relations: { user: true },
      order: { createdAt: "ASC" },
    })
    return shares.map((share) => ({
      userId: share.userId,
      email: share.user.email,
      name: share.user.name,
      role: share.role,
      createdAt: share.createdAt,
    }))
  }

  async shareWithUser(ownerId: string, itineraryId: number, body: Record<string, unknown>) {
    await this.getOwnedItinerary(ownerId, itineraryId)
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
    const role = body.role
    if (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException("Enter a valid email address")
    }
    if (role !== "view" && role !== "edit") {
      throw new BadRequestException("Role must be view or edit")
    }

    const recipient = await this.users.findOne({ where: { email } })
    if (!recipient) {
      throw new NotFoundException("No account found for that email address")
    }
    if (recipient.id === ownerId) {
      throw new BadRequestException("You already own this itinerary")
    }

    const share = this.shares.create({
      itineraryId,
      userId: recipient.id,
      role,
    })
    const saved = await this.shares.save(share)
    return {
      userId: recipient.id,
      email: recipient.email,
      name: recipient.name,
      role: saved.role,
      createdAt: saved.createdAt,
    }
  }

  async updateShare(ownerId: string, itineraryId: number, recipientId: string, role: unknown) {
    await this.getOwnedItinerary(ownerId, itineraryId)
    if (role !== "view" && role !== "edit") {
      throw new BadRequestException("Role must be view or edit")
    }
    const share = await this.shares.findOne({
      where: { itineraryId, userId: recipientId },
      relations: { user: true },
    })
    if (!share) {
      throw new NotFoundException("Share not found")
    }
    share.role = role
    const saved = await this.shares.save(share)
    return {
      userId: share.userId,
      email: share.user.email,
      name: share.user.name,
      role: saved.role,
      createdAt: saved.createdAt,
    }
  }

  async revokeShare(ownerId: string, itineraryId: number, recipientId: string) {
    await this.getOwnedItinerary(ownerId, itineraryId)
    const result = await this.shares.delete({ itineraryId, userId: recipientId })
    if (!result.affected) {
      throw new NotFoundException("Share not found")
    }
  }

  async updateForUser(userId: string, id: number, body: Record<string, unknown>) {
    const access = await this.getAccess(userId, id)
    if (access.role === "view") {
      throw new ForbiddenException("You have view-only access to this itinerary")
    }
    const itinerary = access.itinerary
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

    const saved = await this.itineraries.save(itinerary)
    return { ...saved, accessRole: access.role }
  }

  async deleteForUser(userId: string, id: number) {
    const access = await this.getAccess(userId, id)
    if (access.role !== "owner") {
      throw new ForbiddenException("Only the owner can delete this itinerary")
    }
    await this.itineraries.remove(access.itinerary)
  }

  private async getAccess(userId: string, id: number) {
    if (!Number.isInteger(id) || id < 1) {
      throw new NotFoundException("Itinerary not found")
    }

    const itinerary = await this.itineraries.findOne({ where: { id } })
    if (!itinerary) {
      throw new NotFoundException("Itinerary not found")
    }
    if (itinerary.userId === userId) {
      return { itinerary, role: "owner" as const }
    }

    const share = await this.shares.findOne({ where: { itineraryId: id, userId } })
    if (!share) {
      throw new NotFoundException("Itinerary not found")
    }
    return { itinerary, role: share.role }
  }

  private async getOwnedItinerary(ownerId: string, id: number) {
    if (!Number.isInteger(id) || id < 1) {
      throw new NotFoundException("Itinerary not found")
    }
    const itinerary = await this.itineraries.findOne({ where: { id, userId: ownerId } })
    if (!itinerary) {
      throw new NotFoundException("Itinerary not found")
    }
    return itinerary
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
        userId: user.id,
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
      if (error instanceof ForbiddenException) {
        throw error
      }
      this.logger.error("Failed to save itinerary", error instanceof Error ? error.stack : String(error))
      throw new HttpException(
        { error: "Itinerary was generated but could not be saved" },
        HttpStatus.INTERNAL_SERVER_ERROR,
      )
    }
  }

  private extractText(data: unknown): string | null {
    if (data == null || typeof data !== "object") {
      return null
    }

    const record = data as Record<string, unknown>
    const candidates = record.candidates
    if (!Array.isArray(candidates) || candidates.length === 0) return null

    const candidate = candidates[0]
    if (candidate == null || typeof candidate !== "object") return null
    const content = (candidate as Record<string, unknown>).content
    if (content == null || typeof content !== "object") return null
    const parts = (content as Record<string, unknown>).parts
    if (!Array.isArray(parts)) return null

    const text = parts
      .filter((part): part is Record<string, unknown> => part != null && typeof part === "object")
      .map((part) => part.text)
      .filter((part): part is string => typeof part === "string")
      .join("")
      .trim()

    return text || null
  }

  private async saveItinerary(input: SaveItineraryInput) {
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

    return this.users.manager.transaction(async (manager) => {
      const users = manager.getRepository(User)
      const user = await users.findOne({
        where: { id: input.userId },
        lock: { mode: "pessimistic_write" },
      })
      if (!user) {
        throw new InternalServerErrorException("Authenticated user no longer exists")
      }
      if (user.role !== "super_admin") {
        const count = await manager.getRepository(Itinerary).count({ where: { userId: user.id } })
        if (count >= this.maxItinerariesPerUser) {
          throw new ForbiddenException(this.itineraryLimitMessage)
        }
      }

      user.name = name
      user.image = image
      await users.save(user)

      const itineraries = manager.getRepository(Itinerary)
      return itineraries.save(
        itineraries.create({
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
    })
  }

  private async assertCanCreateItinerary(user: AuthUser) {
    if (user.role === "super_admin") {
      return
    }

    const count = await this.itineraries.count({ where: { userId: user.id } })
    if (count >= this.maxItinerariesPerUser) {
      throw new ForbiddenException(this.itineraryLimitMessage)
    }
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
