import { createHash, randomBytes } from "node:crypto";

import type { Db } from "../../shared";

import type { RefreshTokenRecord, RefreshTokenStore } from "./identity.types";

/** Токен віддається користувачу, у БД лежить лише його sha256. */
export function createRefreshToken(): { token: string; hash: string } {
  const token = randomBytes(48).toString("base64url");

  return { token, hash: hashRefreshToken(token) };
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Сховище refresh-токенів.
 *
 * Запити написані на параметризованому SQL, а не на типізованому
 * клієнті Prisma, бо в середовищі, де додавалася таблиця, клієнт
 * не перегенерувати (engine недоступний). Після `npx prisma generate`
 * реалізацію можна замінити на db.refresh_tokens без змін у сервісі:
 * той працює лише з інтерфейсом RefreshTokenStore.
 */
export class RefreshTokensRepository implements RefreshTokenStore {
  constructor(private readonly db: Db) {}

  async create(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.db.$executeRaw`
      INSERT INTO "refresh_tokens" ("user_id", "token_hash", "expires_at")
      VALUES (${userId}::uuid, ${tokenHash}, ${expiresAt})
    `;
  }

  async findActive(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const rows = await this.db.$queryRaw<
      { id: string; user_id: string; expires_at: Date }[]
    >`
      SELECT "id", "user_id", "expires_at"
      FROM "refresh_tokens"
      WHERE "token_hash" = ${tokenHash}
        AND "revoked_at" IS NULL
        AND "expires_at" > now()
      LIMIT 1
    `;

    const row = rows[0];

    return row ? { id: row.id, userId: row.user_id } : null;
  }

  async revoke(tokenHash: string): Promise<void> {
    await this.db.$executeRaw`
      UPDATE "refresh_tokens"
      SET "revoked_at" = now()
      WHERE "token_hash" = ${tokenHash} AND "revoked_at" IS NULL
    `;
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.db.$executeRaw`
      UPDATE "refresh_tokens"
      SET "revoked_at" = now()
      WHERE "user_id" = ${userId}::uuid AND "revoked_at" IS NULL
    `;
  }
}
