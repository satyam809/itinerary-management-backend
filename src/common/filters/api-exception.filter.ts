import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common"
import { Response } from "express"

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name)

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>()
    const request = host.switchToHttp().getRequest<{ url?: string }>()

    if ((request.url || "").includes("/auth/google/callback")) {
      const frontend = process.env.FRONTEND_URL || "http://localhost:3000"
      this.sendBrowserRedirect(response, `${frontend}/login?error=google`)
      return
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus()
      const raw = exception.getResponse()
      if (this.isApiBody(raw)) {
        response.status(status).json(raw)
        return
      }

      const message =
        typeof raw === "string"
          ? raw
          : (raw as { message?: string | string[] }).message ?? "Request failed"
      const error = Array.isArray(message) ? message.join(", ") : String(message)
      response.status(status).json({ error })
      return
    }

    this.logger.error(exception instanceof Error ? exception.stack : exception)
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ error: "Internal server error" })
  }

  private sendBrowserRedirect(response: Response, url: string) {
    const target = JSON.stringify(url)
    response
      .status(200)
      .type("html")
      .send(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Sign-in</title></head><body><script>location.replace(${target})</script></body></html>`,
      )
  }

  /** Bodies we build ourselves already use `{ error }` and omit Nest's `statusCode`. */
  private isApiBody(raw: unknown): raw is Record<string, unknown> {
    return (
      typeof raw === "object" &&
      raw !== null &&
      typeof (raw as { error?: unknown }).error === "string" &&
      !("statusCode" in raw)
    )
  }
}
