import { Injectable, UnauthorizedException } from "@nestjs/common"
import { AuthGuard } from "@nestjs/passport"

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  handleRequest<T>(err: unknown, user: T) {
    if (err || !user) {
      throw new UnauthorizedException("Sign in to continue")
    }
    return user
  }
}
