import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common"
import { JwtService } from "@nestjs/jwt"
import { InjectRepository } from "@nestjs/typeorm"
import * as bcrypt from "bcryptjs"
import { Repository } from "typeorm"
import { User } from "../entities/user.entity"
import { toPublicUser } from "./auth-user"
import { LoginDto } from "./dto/login.dto"
import { RegisterDto } from "./dto/register.dto"

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  async register(input: RegisterDto) {
    const email = input.email.trim().toLowerCase()
    const name = input.name?.trim() ? input.name.trim().slice(0, 255) : null
    const passwordHash = await bcrypt.hash(input.password, 10)

    const existing = await this.users.findOne({ where: { email } })
    if (existing?.passwordHash) {
      throw new ConflictException("An account with this email already exists")
    }

    const user = existing
      ? await this.users.save(
          this.users.merge(existing, {
            passwordHash,
            name: name ?? existing.name,
          }),
        )
      : await this.users.save(
          this.users.create({
            email,
            name,
            passwordHash,
          }),
        )

    return this.tokenResponse(user)
  }

  async login(input: LoginDto) {
    const email = input.email.trim().toLowerCase()
    const user = await this.users.findOne({ where: { email } })
    if (!user?.passwordHash) {
      throw new UnauthorizedException("Invalid email or password")
    }

    const matches = await bcrypt.compare(input.password, user.passwordHash)
    if (!matches) {
      throw new UnauthorizedException("Invalid email or password")
    }

    return this.tokenResponse(user)
  }

  async upsertGoogleUser(input: { email: string; name?: string | null; image?: string | null }) {
    const email = input.email.trim().toLowerCase()
    const name = input.name?.trim() ? input.name.trim().slice(0, 255) : null
    const image = input.image?.trim() ? input.image.trim().slice(0, 512) : null

    const existing = await this.users.findOne({ where: { email } })
    if (existing) {
      return this.users.save(
        this.users.merge(existing, {
          ...(name ? { name } : {}),
          ...(image ? { image } : {}),
        }),
      )
    }

    return this.users.save(
      this.users.create({
        email,
        name,
        image,
      }),
    )
  }

  signToken(user: { id: string; email: string }) {
    return this.jwt.sign({ sub: user.id, email: user.email })
  }

  private tokenResponse(user: User) {
    return {
      token: this.signToken(user),
      user: toPublicUser(user),
    }
  }
}
