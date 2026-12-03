# Itinerary Creation API

NestJS API for authentication, saved itineraries, and third-party lookups. The Next.js app in `itinerary-creation` is the UI and calls this service.

ORM: **TypeORM** with MySQL.

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env` (database, a Gemini API key, and an optional Unsplash key).

Tables should already match the `User` / `Itinerary` entities. For a fresh empty database you can set `TYPEORM_SYNC=true` once, start the API, then set it back to `false`.

Configure `GOOGLE_CLIENT_ID` in the API environment and the same web client ID as `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in the frontend. Add the frontend URL to the OAuth client's authorized JavaScript origins.

```bash
npm run db:seed   # optional demo data
npm run start:dev
```

The API listens on `http://localhost:3001`.

## API documentation

Start the API, then open Swagger UI at [http://localhost:3001/api/docs](http://localhost:3001/api/docs). The OpenAPI JSON document is available at [http://localhost:3001/api/docs-json](http://localhost:3001/api/docs-json). Protected endpoints use the JWT returned by `POST /auth/google`; in Swagger UI, choose **Authorize** and enter the token.

## Routes

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/google` | Public | Verify a Google ID token and sign in or create an account |
| GET | `/auth/me` | Bearer | Current user |
| POST | `/itineraries/generate` | Bearer | Generate and save an itinerary |
| GET | `/itineraries` | Bearer | List the signed-in user's itineraries |
| GET | `/itineraries/:id` | Bearer | Read one itinerary |
| GET | `/places/search?q=` | Bearer | Place suggestions (OpenStreetMap Nominatim) |
| GET | `/photos/search?query=` | Bearer | Optional trip photo (Unsplash) |
| GET | `/users` | Public | Empty user list kept from the previous API |

Swagger also documents `PUT /itineraries/:id` (update) and `DELETE /itineraries/:id` (delete).
