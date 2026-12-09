import type { UserRole } from "../entities/user.entity"

export type AuthUser = {
  id: string
  email: string
  role: UserRole
  name: string | null
  image: string | null
}

export type PublicUser = AuthUser

export function toPublicUser(user: {
  id: string
  email: string
  role: UserRole
  name: string | null
  image: string | null
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    image: user.image,
  }
}
