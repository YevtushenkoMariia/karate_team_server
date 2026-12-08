-- Верифікації email у застосунку немає, тому новий користувач не має
-- залишатися у статусі VERIFYING: інакше поле нічого не означає,
-- а логін для «неперевірених» або всіх блокує, або нікого.
-- VERIFYING і email_verified лишаємо для майбутнього потоку верифікації.
ALTER TABLE "users" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';

-- Наявні записи, створені з дефолтом VERIFYING, стають активними:
-- вони вже користуються системою.
UPDATE "users" SET "status" = 'ACTIVE' WHERE "status" = 'VERIFYING';
