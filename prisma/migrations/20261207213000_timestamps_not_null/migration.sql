-- У більшості таблиць created_at і updated_at могли бути NULL,
-- хоча в схемі вони мають @default(now()). Спершу заповнюємо
-- порожні значення, далі робимо колонки обов'язковими.

UPDATE "achievements" SET "created_at" = now() WHERE "created_at" IS NULL;
UPDATE "achievements" SET "updated_at" = now() WHERE "updated_at" IS NULL;
ALTER TABLE "achievements" ALTER COLUMN "created_at" SET NOT NULL;
ALTER TABLE "achievements" ALTER COLUMN "updated_at" SET NOT NULL;

UPDATE "clubs" SET "created_at" = now() WHERE "created_at" IS NULL;
ALTER TABLE "clubs" ALTER COLUMN "created_at" SET NOT NULL;

UPDATE "coaches" SET "created_at" = now() WHERE "created_at" IS NULL;
UPDATE "coaches" SET "updated_at" = now() WHERE "updated_at" IS NULL;
ALTER TABLE "coaches" ALTER COLUMN "created_at" SET NOT NULL;
ALTER TABLE "coaches" ALTER COLUMN "updated_at" SET NOT NULL;

UPDATE "groups" SET "created_at" = now() WHERE "created_at" IS NULL;
UPDATE "groups" SET "updated_at" = now() WHERE "updated_at" IS NULL;
ALTER TABLE "groups" ALTER COLUMN "created_at" SET NOT NULL;
ALTER TABLE "groups" ALTER COLUMN "updated_at" SET NOT NULL;

UPDATE "health_reports" SET "created_at" = now() WHERE "created_at" IS NULL;
UPDATE "health_reports" SET "updated_at" = now() WHERE "updated_at" IS NULL;
ALTER TABLE "health_reports" ALTER COLUMN "created_at" SET NOT NULL;
ALTER TABLE "health_reports" ALTER COLUMN "updated_at" SET NOT NULL;

UPDATE "sportsmen" SET "created_at" = now() WHERE "created_at" IS NULL;
UPDATE "sportsmen" SET "updated_at" = now() WHERE "updated_at" IS NULL;
ALTER TABLE "sportsmen" ALTER COLUMN "created_at" SET NOT NULL;
ALTER TABLE "sportsmen" ALTER COLUMN "updated_at" SET NOT NULL;

UPDATE "training_plans" SET "created_at" = now() WHERE "created_at" IS NULL;
UPDATE "training_plans" SET "updated_at" = now() WHERE "updated_at" IS NULL;
ALTER TABLE "training_plans" ALTER COLUMN "created_at" SET NOT NULL;
ALTER TABLE "training_plans" ALTER COLUMN "updated_at" SET NOT NULL;

UPDATE "training_task_reports" SET "created_at" = now() WHERE "created_at" IS NULL;
UPDATE "training_task_reports" SET "updated_at" = now() WHERE "updated_at" IS NULL;
ALTER TABLE "training_task_reports" ALTER COLUMN "created_at" SET NOT NULL;
ALTER TABLE "training_task_reports" ALTER COLUMN "updated_at" SET NOT NULL;

UPDATE "training_tasks" SET "created_at" = now() WHERE "created_at" IS NULL;
UPDATE "training_tasks" SET "updated_at" = now() WHERE "updated_at" IS NULL;
ALTER TABLE "training_tasks" ALTER COLUMN "created_at" SET NOT NULL;
ALTER TABLE "training_tasks" ALTER COLUMN "updated_at" SET NOT NULL;

UPDATE "users_groups" SET "created_at" = now() WHERE "created_at" IS NULL;
UPDATE "users_groups" SET "updated_at" = now() WHERE "updated_at" IS NULL;
ALTER TABLE "users_groups" ALTER COLUMN "created_at" SET NOT NULL;
ALTER TABLE "users_groups" ALTER COLUMN "updated_at" SET NOT NULL;
