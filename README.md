# Itinerary Creation API

NestJS API for authentication, saved itineraries, and third-party lookups. The Next.js app in `itinerary-creation` is the UI and calls this service.

ORM: **TypeORM** with MySQL.

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env` (database, Google OAuth, Ollama, and an optional Unsplash key).

Tables should already match the `User` / `Itinerary` entities. For a fresh empty database you can set `TYPEORM_SYNC=true` once, start the API, then set it back to `false`.

```bash
npm run db:seed   # optional demo data
npm run start:dev
```

The API listens on `http://localhost:3001`.

## Routes

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Email and password sign up |
| POST | `/auth/login` | Public | Email and password sign in |
| GET | `/auth/google` | Public | Start Google sign-in |
| GET | `/auth/google/callback` | Public | Google OAuth callback |
| GET | `/auth/me` | Bearer | Current user |
| POST | `/itineraries/generate` | Bearer | Generate and save an itinerary |
| GET | `/itineraries` | Bearer | List the signed-in user's itineraries |
| GET | `/itineraries/:id` | Bearer | Read one itinerary |
| GET | `/places/search?q=` | Bearer | Place suggestions (OpenStreetMap Nominatim) |
| GET | `/photos/search?query=` | Bearer | Optional trip photo (Unsplash) |
| GET | `/users` | Public | Empty user list kept from the previous API |

Google's authorized redirect URI stays `http://localhost:3000/api/auth/callback/google`. The Next.js app proxies that path to this API.
