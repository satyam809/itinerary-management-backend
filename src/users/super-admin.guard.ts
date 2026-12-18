import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common"
import { AuthUser } from "../auth/auth-user"

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ user?: AuthUser }>()
    if (request.user?.role !== "super_admin") {
      throw new ForbiddenException("Only Super Admins may access user management")
    }
    return true
  }
}
