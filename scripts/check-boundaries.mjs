// Enforces the modular-monolith rules:
//   1. A module imports another module only through its public index.ts.
//   2. `shared/` never imports from `modules/`.
//   3. A module touches only the database tables it owns — через клієнт
//      (`db.users`, `prisma.users`), через деструктуризацію
//      (`const { users } = db`) або в сирому SQL (`$queryRaw`).
// Run: npm run check:boundaries
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const root = resolve(import.meta.dirname, "..");
const srcDir = join(root, "src");
const modulesDir = join(srcDir, "modules");
const sharedDir = join(srcDir, "shared");

// Which module owns which Prisma model. Add new tables here when you add them.
export const TABLE_OWNERS = {
  identity: ["users", "refresh_tokens"],
  members: ["sportsmen", "coaches", "coach_sportsman"],
  groups: ["groups", "users_groups"],
  locations: ["cities", "clubs", "countries"],
  training: [
    "training_plans",
    "training_tasks",
    "training_task_reports",
    "training_plan_users",
    "training_plan_groups",
    "task_categories",
  ],
};

// Згенерований Prisma-клієнт лежить у src/generated: це не наш код,
// межі модулів до нього не застосовуються.
const GENERATED_DIR = join(srcDir, "generated");

/** Як у коді називають клієнт Prisma або транзакцію. */
const CLIENT_NAMES = "db|tx|prisma|client|dbClient";

const PATTERNS = {
  imports: /(?:import|export)[^'"]*?from\s*["']([^"']+)["']/g,
  // db.users.findMany(), this.tx.groups.create(), prisma.cities.upsert()
  property: new RegExp(String.raw`\b(?:${CLIENT_NAMES})\.(\w+)\.`, "g"),
  // db["users"].findMany()
  indexed: new RegExp(
    String.raw`\b(?:${CLIENT_NAMES})\[\s*["'](\w+)["']\s*\]`,
    "g",
  ),
  // const { users, groups } = db;  const { users } = this.tx;
  destructured: new RegExp(
    String.raw`(?:const|let|var)\s*\{([^}]+)\}\s*=\s*(?:this\.)?(?:${CLIENT_NAMES})\b`,
    "g",
  ),
  // await db.$queryRaw`... FROM "refresh_tokens" ...`
  rawSql: /\$(?:query|execute)Raw(?:Unsafe)?[^`]*`([^`]*)`/g,
  // FROM "users", JOIN users, INSERT INTO "users", UPDATE "users"
  sqlTable: /\b(?:from|join|into|update)\s+"?([a-z_][a-z0-9_]*)"?/gi,
};

/** Службові поля клієнта ($transaction, $queryRaw) таблицями не є. */
function isTableName(name) {
  return Boolean(name) && !name.startsWith("$");
}

/**
 * Таблиці, яких торкається файл. Чистa функція: приймає текст,
 * повертає назви — тому поведінку перевіряють тести.
 */
export function collectTableAccesses(source) {
  const tables = new Set();

  for (const [, table] of source.matchAll(PATTERNS.property)) {
    if (isTableName(table)) tables.add(table);
  }

  for (const [, table] of source.matchAll(PATTERNS.indexed)) {
    if (isTableName(table)) tables.add(table);
  }

  for (const [, names] of source.matchAll(PATTERNS.destructured)) {
    for (const part of names.split(",")) {
      // { users, groups: userGroups } → цікавить лише ліва назва.
      const name = part.split(":")[0].trim();
      if (isTableName(name)) tables.add(name);
    }
  }

  for (const [, sql] of source.matchAll(PATTERNS.rawSql)) {
    for (const [, table] of sql.matchAll(PATTERNS.sqlTable)) {
      tables.add(table.toLowerCase());
    }
  }

  return [...tables];
}

function listFiles(dir) {
  if (dir === GENERATED_DIR) {
    return [];
  }

  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? listFiles(path)
      : path.endsWith(".ts")
        ? [path]
        : [];
  });
}

function moduleOf(path) {
  const rel = relative(modulesDir, path);
  return rel.startsWith("..") ? null : rel.split(sep)[0];
}

/** Усі таблиці, які хоч комусь належать: інші назви — не таблиці. */
const KNOWN_TABLES = new Set(Object.values(TABLE_OWNERS).flat());

function checkFile(file) {
  const source = readFileSync(file, "utf8");
  const fileModule = moduleOf(file);
  const where = relative(root, file);
  const errors = [];

  for (const [, specifier] of source.matchAll(PATTERNS.imports)) {
    if (!specifier.startsWith(".")) continue;

    const target = resolve(dirname(file), specifier);
    const targetModule = moduleOf(target);

    if (file.startsWith(sharedDir) && targetModule) {
      errors.push(
        `${where}: shared code must not import from modules ("${specifier}")`,
      );
    }

    if (targetModule && fileModule && targetModule !== fileModule) {
      const moduleRoot = join(modulesDir, targetModule);
      if (target !== moduleRoot && target !== join(moduleRoot, "index")) {
        errors.push(
          `${where}: import "${specifier}" reaches into module "${targetModule}" internals; import from "../${targetModule}" instead`,
        );
      }
    }
  }

  if (fileModule) {
    const owned = TABLE_OWNERS[fileModule] ?? [];

    for (const table of collectTableAccesses(source)) {
      // Сире SQL дає й назви не-таблиць (CTE, аліаси): лишаємо тільки
      // те, що хтось справді має у власності.
      if (!KNOWN_TABLES.has(table)) continue;
      if (owned.includes(table)) continue;

      errors.push(
        `${where}: module "${fileModule}" touches table "${table}" it does not own; use the owning module's API`,
      );
    }
  }

  return errors;
}

export function checkBoundaries() {
  return listFiles(srcDir).flatMap(checkFile);
}

// Запуск як скрипта (а не імпорт із тестів).
if (process.argv[1] === import.meta.filename) {
  const errors = checkBoundaries();

  if (errors.length > 0) {
    console.error(`Module boundary violations (${errors.length}):\n`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exit(1);
  }

  console.log("Module boundaries OK");
}
