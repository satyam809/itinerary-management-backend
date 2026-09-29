export type AuthUser = {
  id: string
  email: string
  name: string | null
  image: string | null
}

export type PublicUser = AuthUser

export function toPublicUser(user: {
  id: string
  email: string
  name: string | null
  image: string | null
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    image: user.image,
  }
}
