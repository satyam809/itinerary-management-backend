import { Injectable, UnauthorizedException } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { InjectRepository } from "@nestjs/typeorm"
import { PassportStrategy } from "@nestjs/passport"
import { ExtractJwt, Strategy } from "passport-jwt"
import { Repository } from "typeorm"
import { User } from "../entities/user.entity"
import { AuthUser, toPublicUser } from "./auth-user"

type JwtPayload = {
  sub: string
  email: string
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>("JWT_SECRET") || "dev-only-change-me",
    })
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.users.findOne({ where: { id: payload.sub } })
    if (!user) {
      throw new UnauthorizedException("Sign in to continue")
    }
    if (!user.isActive) {
      throw new UnauthorizedException("This account has been disabled. Contact an administrator.")
    }
    return toPublicUser(user)
  }
}
