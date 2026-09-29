/** Parses mysql://USER:PASSWORD@HOST:PORT/DATABASE into TypeORM connection fields. */
export function parseDatabaseUrl(url: string) {
  const parsed = new URL(url)
  if (!parsed.protocol.startsWith("mysql")) {
    throw new Error("DATABASE_URL must be a mysql:// connection string")
  }

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 3306,
    username: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ""),
  }
}
