import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository } from "typeorm"
import { AuthUser } from "../auth/auth-user"
import { Itinerary } from "../entities/itinerary.entity"
import { ItineraryShare } from "../entities/itinerary-share.entity"
import { User } from "../entities/user.entity"

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Itinerary) private readonly itineraries: Repository<Itinerary>,
    @InjectRepository(ItineraryShare) private readonly shares: Repository<ItineraryShare>,
  ) {}

  async list(
    currentUserId: string,
    options: {
      page?: string
      limit?: string
      sortBy?: string
      sortDirection?: string
      search?: string
    } = {},
  ) {
    const page = this.parsePositiveInteger(options.page, 1)
    const limit = Math.min(this.parsePositiveInteger(options.limit, 10), 100)
    const sortColumn =
      options.sortBy === "name"
        ? "user.name"
        : options.sortBy === "email"
          ? "user.email"
          : "user.createdAt"
    const sortDirection = options.sortDirection === "asc" ? "ASC" : "DESC"
    const search = options.search?.trim()
    const query = this.users
      .createQueryBuilder("user")
      .select([
        "user.id",
        "user.name",
        "user.email",
        "user.role",
        "user.image",
        "user.isActive",
        "user.createdAt",
      ])
      .where("user.id != :currentUserId", { currentUserId })

    if (search) {
      query.andWhere(
        "(LOWER(user.name) LIKE :search OR LOWER(user.email) LIKE :search)",
        { search: `%${search.toLowerCase()}%` },
      )
    }

    const total = await query.getCount()
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const safePage = Math.min(page, totalPages)
    const offset = (safePage - 1) * limit
    const items = await query
      .orderBy(sortColumn, sortDirection)
      .addOrderBy("user.id", "ASC")
      .skip(offset)
      .take(limit)
      .getMany()
    const userIds = items.map(({ id }) => id)
    const createdCounts = userIds.length
      ? await this.itineraries
          .createQueryBuilder("itinerary")
          .select("itinerary.userId", "userId")
          .addSelect("COUNT(*)", "count")
          .where("itinerary.userId IN (:...userIds)", { userIds })
          .groupBy("itinerary.userId")
          .getRawMany<{ userId: string; count: string }>()
      : []
    const sharedCounts = userIds.length
      ? await this.shares
          .createQueryBuilder("share")
          .innerJoin("share.itinerary", "itinerary")
          .select("itinerary.userId", "userId")
          .addSelect("COUNT(DISTINCT share.itineraryId)", "count")
          .where("itinerary.userId IN (:...userIds)", { userIds })
          .groupBy("itinerary.userId")
          .getRawMany<{ userId: string; count: string }>()
      : []
    const createdCountByUser = new Map(
      createdCounts.map(({ userId, count }): [string, number] => [userId, Number(count)]),
    )
    const sharedCountByUser = new Map(
      sharedCounts.map(({ userId, count }): [string, number] => [userId, Number(count)]),
    )

    return {
      items: items.map((item) => ({
        ...item,
        createdItinerariesCount: createdCountByUser.get(item.id) ?? 0,
        sharedItinerariesCount: sharedCountByUser.get(item.id) ?? 0,
      })),
      total,
      page: safePage,
      limit,
      totalPages,
    }
  }

  private parsePositiveInteger(value: string | undefined, fallback: number) {
    if (!value || !/^\d+$/.test(value)) return fallback
    const parsed = Number(value)
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback
  }

  async setStatus(id: string, isActive: boolean, currentUser: AuthUser) {
    const user = await this.users.findOne({ where: { id } })
    if (!user) {
      throw new NotFoundException("User not found")
    }
    if (!isActive && user.id === currentUser.id) {
      throw new BadRequestException("You cannot disable your own account")
    }

    user.isActive = isActive
    const updatedUser = await this.users.save(user)

    return {
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        image: updatedUser.image,
        isActive: updatedUser.isActive,
        createdAt: updatedUser.createdAt,
      },
    }
  }
}
