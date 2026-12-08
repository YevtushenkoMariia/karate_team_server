import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { loadConfig } from "../src/config";

const REQUIRED_ENV = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  JWT_SECRET: "test-secret",
};

const MANAGED_KEYS = [
  "DATABASE_URL",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "REFRESH_TOKEN_TTL_DAYS",
  "PORT",
  "NODE_ENV",
  "ORIGIN_FRONTEND_URL",
  "PUBLIC_API_URL",
] as const;

let snapshot: Record<string, string | undefined> = {};

beforeEach(() => {
  snapshot = Object.fromEntries(
    MANAGED_KEYS.map((key) => [key, process.env[key]]),
  );

  for (const key of MANAGED_KEYS) {
    delete process.env[key];
  }

  Object.assign(process.env, REQUIRED_ENV);
});

afterEach(() => {
  for (const key of MANAGED_KEYS) {
    const value = snapshot[key];

    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("loadConfig", () => {
  it("має робочі значення за замовчуванням", () => {
    const config = loadConfig();

    expect(config.port).toBe(4000);
    expect(config.jwtExpiresIn).toBe("15m");
    expect(config.refreshTtlDays).toBe(30);
    expect(config.isProduction).toBe(false);
  });

  it("падає без обов'язкової змінної", () => {
    delete process.env.JWT_SECRET;

    expect(() => loadConfig()).toThrow(/JWT_SECRET/);
  });

  it("вимагає адресу клієнта в production", () => {
    process.env.NODE_ENV = "production";

    expect(() => loadConfig()).toThrow(/ORIGIN_FRONTEND_URL/);
  });

  describe("JWT_EXPIRES_IN", () => {
    it.each(["30s", "15m", "2h", "7d", "900", "1.5h"])(
      "приймає %s",
      (value) => {
        process.env.JWT_EXPIRES_IN = value;

        expect(loadConfig().jwtExpiresIn).toBe(value);
      },
    );

    it.each(["", "abc", "15 minutes", "m15", "15x"])(
      "відхиляє %s на старті",
      (value) => {
        process.env.JWT_EXPIRES_IN = value;

        expect(() => loadConfig()).toThrow(/JWT_EXPIRES_IN/);
      },
    );
  });

  describe("числові змінні", () => {
    it("відхиляє нечисловий PORT", () => {
      process.env.PORT = "eight-thousand";

      expect(() => loadConfig()).toThrow(/PORT/);
    });

    it.each(["0", "-5", "7.5", "багато"])(
      "відхиляє REFRESH_TOKEN_TTL_DAYS=%s",
      (value) => {
        process.env.REFRESH_TOKEN_TTL_DAYS = value;

        expect(() => loadConfig()).toThrow(/REFRESH_TOKEN_TTL_DAYS/);
      },
    );

    it("приймає коректний термін життя refresh-токена", () => {
      process.env.REFRESH_TOKEN_TTL_DAYS = "14";

      expect(loadConfig().refreshTtlDays).toBe(14);
    });
  });
});
