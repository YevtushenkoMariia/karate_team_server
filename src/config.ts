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
  const port = Number(process.env.PORT ?? 4000);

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
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "15m",
    refreshTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),
    corsOrigin,
    publicUrl: process.env.PUBLIC_API_URL ?? `http://localhost:${port}`,
  };
}
