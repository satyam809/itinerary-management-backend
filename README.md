# Itinerary Creation API

NestJS API for authentication, saved itineraries, and third-party lookups. The Next.js app in `itinerary-creation` is the UI and calls this service.

ORM: **TypeORM** with MySQL.

## Setup

```bash
npm install
cp .env.example .env
```

Fill in `.env` (database, a Gemini API key, and an optional Unsplash key). Gemini's model URL, unavailable retry count, and retry delay are configurable with `GEMINI_API_URL`, `GEMINI_UNAVAILABLE_RETRIES`, and `GEMINI_RETRY_DELAY_MS` (defaults: the Gemini 3.5 Flash Lite endpoint, `2`, and `500` ms).

Database migrations run automatically when the API starts. Ensure the MySQL user can create tables and migration metadata; no manual SQL step is needed.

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

Regular accounts can create up to `MAX_ITINERARIES_PER_USER` itineraries, configured in `.env` (defaults to `5`). The super-admin account is exempt. Further creation attempts return `403 Forbidden` with a message describing the configured maximum.

`GET /itineraries/:id/shares` lists collaborators. `POST /itineraries/:id/shares` shares with an existing user by email using `{ "email": "...", "role": "view" | "edit" }`. `PUT /itineraries/:id/shares/:userId` changes their role, and `DELETE` on that route revokes access. Only owners can manage collaborators or delete itineraries; owners and editors can update itinerary content.

Swagger also documents `PUT /itineraries/:id` (update) and `DELETE /itineraries/:id` (delete).
