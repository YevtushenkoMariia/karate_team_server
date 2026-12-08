# karate-team-server

API платформи **KARATE TEAM** — тренувального застосунку для секцій
кіокушин карате: тренер веде групи й тренувальні плани, спортсмен
бачить призначені завдання та звітує про їх виконання.

Клієнтська частина — у репозиторії `karate-team-client`.

## Стек

| Шар            | Інструмент                                 |
| -------------- | ------------------------------------------ |
| Сервер         | Fastify 5                                  |
| Схеми й типи   | TypeBox + `@fastify/type-provider-typebox` |
| База даних     | PostgreSQL + Prisma 7 (`prisma-client`)    |
| Автентифікація | JWT (access + refresh у БД), bcryptjs      |
| Логи           | pino (`pino-pretty` у розробці)            |
| Тести          | Vitest                                     |
| Якість коду    | oxlint, Prettier, husky + lint-staged      |
| Збірка         | TypeScript 7, Docker (multi-stage)         |

## Швидкий старт

Потрібні **Node.js 22+** і доступ до PostgreSQL (локальної або Neon).

```bash
npm install                     # залежності
cp .env.example .env            # і заповнити значення
npx prisma generate             # клієнт у src/generated/prisma
npx prisma migrate deploy       # застосувати міграції
npx prisma db seed              # довідники + адмін (необов'язково)
npm run dev                     # http://localhost:4000
```

`npm install` сам нічого не генерує: `prisma generate` виконується у
`npm run build`, а в розробці його треба запустити один раз після
клонування або зміни `schema.prisma`.

## Змінні оточення

| Змінна                   | Обов'язкова      | Типове значення         | Призначення                                             |
| ------------------------ | ---------------- | ----------------------- | ------------------------------------------------------- |
| `DATABASE_URL`           | так              | —                       | Рядок підключення до PostgreSQL                         |
| `JWT_SECRET`             | так              | —                       | Підпис access-токенів                                   |
| `ORIGIN_FRONTEND_URL`    | так у production | —                       | Адреса клієнта для CORS (на проді без неї запуск падає) |
| `PORT`                   | ні               | `4000`                  | Порт HTTP-сервера                                       |
| `NODE_ENV`               | ні               | `development`           | `production` вимикає Swagger і вмикає строгий CORS      |
| `JWT_EXPIRES_IN`         | ні               | `15m`                   | Час життя access-токена                                 |
| `REFRESH_TOKEN_TTL_DAYS` | ні               | `30`                    | Час життя refresh-токена                                |
| `PUBLIC_API_URL`         | ні               | `http://localhost:PORT` | Адреса API в описі OpenAPI                              |
| `SHADOW_DATABASE_URL`    | ні               | —                       | Тіньова база для `prisma migrate dev`                   |
| `ADMIN_EMAIL`            | лише для сіду    | —                       | Пошта першого адміністратора                            |
| `ADMIN_PASSWORD`         | лише для сіду    | —                       | Пароль першого адміністратора                           |
| `ADMIN_NAME`             | ні               | `Admin`                 | Ім'я адміністратора в сіді                              |
| `ADMIN_SURNAME`          | ні               | `Account`               | Прізвище адміністратора в сіді                          |

Конфіг читається й перевіряється один раз на старті (`src/config.ts`),
тому відсутній секрет валить застосунок одразу, а не на першому запиті.

## Скрипти

| Команда                    | Що робить                                          |
| -------------------------- | -------------------------------------------------- |
| `npm run dev`              | Запуск із перезавантаженням (`tsx watch`)          |
| `npm run build`            | `clean` + `prisma generate` + компіляція в `dist/` |
| `npm run clean`            | Видалити `dist/`                                   |
| `npm start`                | Запуск собраного `dist/index.js`                   |
| `npm run typecheck`        | Перевірка типів (разом із тестами й сідом)         |
| `npm test`                 | Тести Vitest                                       |
| `npm run lint`             | oxlint                                             |
| `npm run check:boundaries` | Перевірка меж модулів                              |
| `npm run format`           | Prettier по репозиторію                            |

## Структура

```
src/
  app.ts               # композиція: плагіни, реєстрація модулів
  index.ts             # запуск і коректне завершення
  config.ts            # читання й перевірка env
  shared/              # спільне: БД, HTTP-обгортки, схеми, помилки
  modules/
    identity/          # реєстрація, вхід, refresh, logout
    members/           # профілі спортсменів і тренерів, зв'язок тренер↔спортсмен
    groups/            # групи, вступ за кодом, учасники
    locations/         # довідники міст і клубів
    training/          # тренувальні плани, завдання, звіти
  generated/prisma/    # клієнт Prisma (генерується, не комітиться)
```

Кожен модуль має публічний `index.ts`: інші модулі користуються лише
ним і не заходять у внутрішні файли. Таблиці теж належать модулям —
`npm run check:boundaries` падає, якщо модуль читає чужу таблицю або
імпортує щось в обхід публічного API. Доступ до таблиці перевірка
бачить у будь-якій формі: через клієнт (`db.users`, `prisma.users`),
через деструктуризацію (`const { users } = db`) і в сирому SQL
(`$queryRaw`).

Детальніше — у `docs/ukr/architecture.md` (англійська версія —
`docs/eng/architecture.md`).

## API

Усі шляхи під префіксом `/api/v1`:

| Префікс               | Модуль    | Приклади                                    |
| --------------------- | --------- | ------------------------------------------- |
| `/api/v1/auth`        | identity  | `register`, `login`, `refresh`, `logout`    |
| `/api/v1/me/profile`  | members   | свій профіль (`GET`, `PATCH`)               |
| `/api/v1/members/:id` | members   | чужий профіль, призначення тренерів         |
| `/api/v1/groups`      | groups    | список, створення, вступ за кодом, учасники |
| `/api/v1/location`    | locations | міста, клуби                                |
| `/api/v1/training`    | training  | плани, завдання, призначення, звіти         |

- `GET /health` — перевірка стану (використовується в Docker HEALTHCHECK).
- `GET /docs` — Swagger UI; у production не реєструється.
- Відповіді з помилками мають один формат:
  `{ statusCode, error, message }`.
- Списки підтримують пагінацію: `limit` (1…100, типово 50) і
  `offset`.

## База даних і міграції

Схема — `prisma/schema.prisma`, міграції — `prisma/migrations`.

```bash
npx prisma migrate dev --name опис_зміни   # розробка: створити й застосувати
npx prisma migrate deploy                  # прод: застосувати наявні
npx prisma studio                          # переглянути дані
```

Порядок змін схеми, baseline після introspection і перевірки перед
комітом описані в `docs/ukr/database-migrations.md`,
`docs/ukr/database-update-checklist.md` і
`docs/ukr/database-constraints.md`.

## Тести

```bash
npm test
```

Тести не потребують бази: сервіси працюють через інтерфейси сховищ, а в
тестах підставляються їх прості реалізації (`tests/helpers/test-db.ts`).
Інтеграційні тести піднімають застосунок через `app.inject()`.

## Docker

```bash
docker build -t karate-team-server .
docker run --env-file .env -p 4000:4000 karate-team-server
```

Образ багатоступеневий: збірка окремо, у фінальний шар потрапляють лише
`dist/`, залежності без dev і міграції для `prisma migrate deploy`.

## Архітектурні рішення

Рішення, які важко відмінити (UUID як ключі, пояси через `@map`,
baseline міграцій), записані в `docs/adr` — там контекст, наслідки й
розглянуті альтернативи.

## Залежності

Патчі й мінорні версії приносить Dependabot щопонеділка; мажорні
оновлення ключових пакетів беруться вручну за планом із
`docs/ukr/dependencies.md`.

## CI/CD

GitHub Actions: перевірка типів, lint, межі модулів і тести на кожен
push; опис — `docs/ukr/ci-cd.md`.
