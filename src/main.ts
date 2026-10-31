import { ValidationPipe } from "@nestjs/common"
import { NestFactory } from "@nestjs/core"
import { AppModule } from "./app.module"
import { ApiExceptionFilter } from "./common/filters/api-exception.filter"

async function bootstrap() {
  const app = await NestFactory.create(AppModule)
  const frontendUrls = (process.env.FRONTEND_URL || "http://localhost:3000")
    .split(",")
    .map((url) => url.trim().replace(/\/$/, ""))
    .filter(Boolean)

  app.enableCors({
    origin: (origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) => {
      if (!origin || frontendUrls.includes(origin.replace(/\/$/, ""))) {
        callback(null, true)
        return
      }
      callback(new Error(`Origin not allowed by CORS: ${origin}`))
    },
    credentials: true,
    methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  )
  app.useGlobalFilters(new ApiExceptionFilter())

  const port = Number(process.env.PORT) || 3001
  await app.listen(port)
  console.log(`API listening on http://localhost:${port}`)
}

bootstrap()
