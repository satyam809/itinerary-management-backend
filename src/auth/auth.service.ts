import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { JwtService } from "@nestjs/jwt"
import { InjectRepository } from "@nestjs/typeorm"
import { OAuth2Client } from "google-auth-library"
import { Repository } from "typeorm"
import { User } from "../entities/user.entity"
import { toPublicUser } from "./auth-user"
import { GoogleLoginDto } from "./dto/google-login.dto"

@Injectable()
export class AuthService {
  private readonly googleClient = new OAuth2Client()

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async googleLogin(input: GoogleLoginDto) {
    const clientId = this.config.get<string>("GOOGLE_CLIENT_ID")
    if (!clientId) {
      throw new InternalServerErrorException("Google sign-in is not configured")
    }

    let payload
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: input.credential,
        audience: clientId,
      })
      payload = ticket.getPayload()
    } catch {
      throw new UnauthorizedException("Invalid Google credential")
    }

    if (!payload?.email || payload.email_verified !== true) {
      throw new UnauthorizedException("A verified Google email is required")
    }

    const email = payload.email.trim().toLowerCase()
    const existing = await this.users.findOne({ where: { email } })
    if (existing && !existing.isActive) {
      throw new ForbiddenException("This account has been disabled. Contact an administrator.")
    }
    const role =
      email === "satyamshivam570@gmail.com" ? "super_admin" : existing?.role ?? "user"
    const profile = {
      name: payload.name?.slice(0, 255) || existing?.name || null,
      image: payload.picture?.slice(0, 512) || existing?.image || null,
      emailVerified: existing?.emailVerified ?? new Date(),
      role,
    }
    const user = existing
      ? await this.users.save(this.users.merge(existing, profile))
      : await this.users.save(
          this.users.create({
            email,
            ...profile,
            passwordHash: null,
          }),
        )

    return this.tokenResponse(user)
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
