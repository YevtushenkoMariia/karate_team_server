import { describe, expect, it } from "vitest";

// @ts-expect-error — скрипт перевірки меж без типів, нас цікавить поведінка.
import { collectTableAccesses } from "../scripts/check-boundaries.mjs";

const tablesOf = (source: string): string[] =>
  (collectTableAccesses(source) as string[]).toSorted();

describe("collectTableAccesses", () => {
  it("бачить звичайний доступ через клієнт і транзакцію", () => {
    expect(
      tablesOf(`
        await this.db.users.findMany();
        await tx.groups.create({ data });
      `),
    ).toEqual(["groups", "users"]);
  });

  it("бачить доступ через інші назви клієнта", () => {
    expect(tablesOf("await prisma.cities.upsert({});")).toEqual(["cities"]);
  });

  it("не вважає службові методи клієнта таблицями", () => {
    expect(
      tablesOf("await db.$transaction(fn); await db.$queryRaw`SELECT 1`;"),
    ).toEqual([]);
  });

  it("бачить деструктуризацію клієнта", () => {
    expect(
      tablesOf(`
        const { users, coaches: coachRepo } = this.db;
        await users.findFirst();
      `),
    ).toEqual(["coaches", "users"]);
  });

  it("бачить таблиці в сирому SQL", () => {
    expect(
      tablesOf(`
        await this.db.$executeRaw\`
          INSERT INTO "refresh_tokens" ("user_id") VALUES (\${id})
        \`;
      `),
    ).toEqual(["refresh_tokens"]);
  });

  it("бачить таблиці в SELECT ... FROM ... JOIN", () => {
    expect(
      tablesOf(
        'await db.$queryRaw`SELECT * FROM "users" u JOIN groups g ON true`;',
      ),
    ).toEqual(["groups", "users"]);
  });
});
