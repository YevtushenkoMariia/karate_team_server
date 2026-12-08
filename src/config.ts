export type AppConfig = {
  port: number;
  nodeEnv: string;
  isProduction: boolean;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  refreshTtlDays: number;
  corsOrigin: string | undefined;
  /** Адреса, під якою API доступне зовні (для OpenAPI). */
  publicUrl: string;
};

/**
 * jsonwebtoken приймає або число секунд, або рядок виду "15m" / "7d".
 * Помилку в цьому значенні видно лише під час видачі токена, тому
 * перевіряємо формат на старті.
 */
const JWT_EXPIRES_IN_PATTERN = /^\d+(\.\d+)?\s*(ms|s|m|h|d|w|y)?$/i;

function jwtExpiresIn(): string {
  const value = (process.env.JWT_EXPIRES_IN ?? "15m").trim();

  if (!JWT_EXPIRES_IN_PATTERN.test(value)) {
    throw new Error(
      `Invalid JWT_EXPIRES_IN: "${value}". Expected seconds ("900") or a duration ("15m", "7d")`,
    );
  }

  return value;
}

function positiveInteger(name: string, fallback: number): number {
  const raw = process.env[name];

  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }

  const value = Number(raw);

  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Invalid ${name}: "${raw}". Expected a positive integer`);
  }

  return value;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

// Read and validate env once at startup, so a missing secret fails fast
// instead of on the first request.
export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  const isProduction = nodeEnv === "production";
  const port = positiveInteger("PORT", 4000);

  // Без цієї адреси CORS став би "*" разом із credentials: true,
  // тому на проді вона обов'язкова.
  const corsOrigin = isProduction
    ? required("ORIGIN_FRONTEND_URL")
    : process.env.ORIGIN_FRONTEND_URL;

  return {
    port,
    nodeEnv,
    isProduction,
    databaseUrl: required("DATABASE_URL"),
    jwtSecret: required("JWT_SECRET"),
    // Короткий access-токен: вікно для викраденого токена мале,
    // а безперервність сесії дає refresh-токен із БД.
    jwtExpiresIn: jwtExpiresIn(),
    refreshTtlDays: positiveInteger("REFRESH_TOKEN_TTL_DAYS", 30),
    corsOrigin,
    publicUrl: process.env.PUBLIC_API_URL ?? `http://localhost:${port}`,
  };
}
