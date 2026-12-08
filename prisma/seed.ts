import "dotenv/config";

import bcrypt from "bcryptjs";

import { role_type, user_status_type } from "../src/generated/prisma/client";
import { createDb } from "../src/shared/db";
import { logger } from "../src/shared/logger";

/**
 * Наповнення нової бази довідниками та першим адміністратором.
 * Скрипт ідемпотентний: повторний запуск нічого не дублює.
 *
 * Адмін створюється лише якщо задані ADMIN_EMAIL і ADMIN_PASSWORD —
 * пароля в коді немає, бо публічна реєстрація адміна заборонена
 * і саме цей шлях лишається єдиним.
 */
const COUNTRY = "Україна";

const CITIES = [
  "Київ",
  "Львів",
  "Харків",
  "Одеса",
  "Дніпро",
  "Запоріжжя",
  "Вінниця",
  "Івано-Франківськ",
  "Тернопіль",
  "Чернівці",
];

const TASK_CATEGORIES = [
  "Кіхон",
  "Ката",
  "Кумітe",
  "Загальна фізична підготовка",
  "Розтяжка",
  "Дихальні вправи",
  "Теорія",
];

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("Missing required environment variable: DATABASE_URL");
  }

  const db = createDb(databaseUrl);

  try {
    const country = await db.countries.upsert({
      where: { name: COUNTRY },
      update: {},
      create: { name: COUNTRY },
      select: { id: true },
    });

    for (const name of CITIES) {
      await db.cities.upsert({
        where: { name },
        update: { country_id: country.id },
        create: { name, country_id: country.id },
      });
    }

    for (const name of TASK_CATEGORIES) {
      await db.task_categories.upsert({
        where: { name },
        update: {},
        create: { name },
      });
    }

    logger.info(
      { cities: CITIES.length, categories: TASK_CATEGORIES.length },
      "Reference data is up to date",
    );

    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password) {
      logger.warn(
        "ADMIN_EMAIL or ADMIN_PASSWORD is not set — skipping the admin account",
      );
      return;
    }

    const existingAdmin = await db.users.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingAdmin) {
      logger.info({ email }, "Admin account already exists");
      return;
    }

    const admin = await db.users.create({
      data: {
        name: process.env.ADMIN_NAME ?? "Admin",
        surname: process.env.ADMIN_SURNAME ?? "Account",
        email,
        password: await bcrypt.hash(password, 12),
        role: role_type.ADMIN,
        status: user_status_type.ACTIVE,
        email_verified: true,
      },
      select: { id: true },
    });

    logger.info({ userId: admin.id }, "Admin account created");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  logger.error({ err: error }, "Seed failed");
  process.exit(1);
});
