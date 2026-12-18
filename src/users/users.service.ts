import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"
import { Not, Repository } from "typeorm"
import { AuthUser } from "../auth/auth-user"
import { User } from "../entities/user.entity"

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  async list(currentUserId: string) {
    const records = await this.users.find({
      where: { id: Not(currentUserId) },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        image: true,
        isActive: true,
        createdAt: true,
      },
      order: { createdAt: "ASC" },
    })
    return { users: records }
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
