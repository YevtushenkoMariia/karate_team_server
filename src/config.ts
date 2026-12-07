export type AppConfig = {
  port: number;
  nodeEnv: string;
  isProduction: boolean;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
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
  const port = Number(process.env.PORT ?? 4000);

  return {
    port,
    nodeEnv,
    isProduction: nodeEnv === "production",
    databaseUrl: required("DATABASE_URL"),
    jwtSecret: required("JWT_SECRET"),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "1d",
    corsOrigin: process.env.ORIGIN_FRONTEND_URL,
    publicUrl: process.env.PUBLIC_API_URL ?? `http://localhost:${port}`,
  };
}
