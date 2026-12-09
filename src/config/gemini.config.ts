import { registerAs } from "@nestjs/config"

const DEFAULT_GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent"

function readIntegerEnvironmentVariable(
  name: string,
  defaultValue: number,
  minimum: number,
): number {
  const value = process.env[name]?.trim()
  if (!value) {
    return defaultValue
  }

  const parsedValue = Number(value)
  if (!Number.isSafeInteger(parsedValue) || parsedValue < minimum) {
    throw new Error(`${name} must be an integer greater than or equal to ${minimum}`)
  }

  return parsedValue
}

export const geminiConfig = registerAs("gemini", () => ({
  apiUrl: process.env.GEMINI_API_URL?.trim() || DEFAULT_GEMINI_API_URL,
  unavailableRetries: readIntegerEnvironmentVariable("GEMINI_UNAVAILABLE_RETRIES", 2, 0),
  retryDelayMs: readIntegerEnvironmentVariable("GEMINI_RETRY_DELAY_MS", 500, 0),
}))
