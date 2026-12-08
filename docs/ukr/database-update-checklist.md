# Чи треба оновлювати базу: покрокова перевірка

Інструкція для ситуації, коли в коді з'явилися нові міграції
(`prisma/migrations/...`), а база на Neon може бути ще в старому стані.
Усі команди виконуються в PowerShell у папці `karate-team-server`.

## Коли запускати перевірку

- після `git pull` або злиття гілки, де змінювався `prisma/schema.prisma`
  чи з'явилися нові папки в `prisma/migrations/`;
- перед демонстрацією, деплоєм або захистом;
- коли сервер падає з помилками на зразок `relation "..." does not exist`,
  `column "..." does not exist`, `type "..." does not exist`.

## Крок 0. Підготовка

1. `node_modules` мають бути встановлені на Windows (`npm ci`). Якщо їх
   ставили з WSL, Docker чи Linux, Prisma і `tsx` не запустяться: видаліть
   папку `node_modules` і виконайте `npm ci` ще раз.
2. Перевірте в `.env`, що активний (не закоментований) `DATABASE_URL`
   вказує саме на ту базу, яку ви хочете оновити. Prisma візьме саме її.
   Назву бази й хост видно в першому рядку виводу `migrate status`.

## Крок 1. Подивитися стан

```powershell
npx prisma migrate status
```

Як читати результат:

| Що пише Prisma                                                                                              | Що це означає                                | Що робити                                                                                  |
| ----------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `Database schema is up to date!`                                                                            | Усі міграції вже в базі                      | Нічого. За потреби `npx prisma generate`                                                   |
| `The last common migration is: 0_init` + список `have not yet been applied`                                 | Є нові міграції, яких ще немає в базі        | Кроки 2–6                                                                                  |
| `not found locally`: `20260727182315_init`, `20260727182413_add_email_verified`, `20260802184330_add_0_kyu` | Записи старого ланцюжка міграцій до baseline | **Це нормально.** Не видаляйте їх із бази                                                  |
| У списку `not yet been applied` є сам `0_init`                                                              | Baseline не позначено в цій базі             | **Зупиніться.** Див. [database-migrations.md](database-migrations.md), розділ про baseline |
| `failed` / помилка `P3009`                                                                                  | Якась міграція раніше впала посередині       | Див. розділ «Якщо міграція впала»                                                          |

## Крок 2. Прочитати SQL очікуваних міграцій

Для кожної міграції зі списку відкрийте
`prisma/migrations/<назва>/migration.sql` і знайдіть операції, які можуть
зіпсувати або загубити дані, чи впасти на наявних рядках:

| Операція в SQL                                    | Ризик                                                        | Що перевірити                                                               |
| ------------------------------------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `ALTER COLUMN ... TYPE ... USING (...)`           | Значення, що не підходять під новий тип, можуть стати `NULL` | Які значення зараз у колонці (`SELECT колонка, count(*) ... GROUP BY 1`)    |
| `SET NOT NULL`                                    | Впаде, якщо в колонці є `NULL`                               | Чи міграція сама заповнює порожні значення (`UPDATE ... WHERE ... IS NULL`) |
| `CREATE UNIQUE INDEX`                             | Впаде, якщо є дублікати                                      | Запит на дублікати (`GROUP BY ... HAVING count(*) > 1`)                     |
| `ADD CONSTRAINT ... CHECK`                        | Впаде, якщо наявні рядки порушують правило                   | Запит на рядки, що порушують умову                                          |
| `DROP TABLE`, `DROP COLUMN`                       | Дані зникнуть назавжди                                       | Чи ці дані справді більше не потрібні                                       |
| `CREATE TYPE`, `CREATE TABLE` без `IF NOT EXISTS` | Впаде, якщо об'єкт уже створено вручну                       | Чи немає вже такого об'єкта в базі                                          |

Міграції з `IF NOT EXISTS`, `CREATE INDEX` та `UPDATE ... WHERE ... IS NULL`
зазвичай безпечні.

## Крок 3. Зробити резервну копію

У консолі Neon: **Branches → Create branch** від поточної гілки бази.
Це миттєва копія. Якщо щось піде не так, можна повернутися до неї або
порівняти дані.

## Крок 4. Перевірити дані (SQL Editor у Neon)

Виконайте запити з кроку 2 для ризикованих міграцій. Приклад для
міграцій, доданих у грудні 2026:

```sql
-- 20261121230500_gender_type_enum: усе, крім MALE/FEMALE/OTHER, стане NULL
SELECT gender, count(*) FROM users GROUP BY gender;

-- 20261121234000_add_missing_indexes: дублікати зламають унікальний індекс
SELECT task_id, author_id, count(*) FROM training_task_reports
GROUP BY 1, 2 HAVING count(*) > 1;

-- 20261207214500_check_constraints: рядки, які порушують нові правила
SELECT id FROM users WHERE position('@' in email) <= 1;
SELECT id FROM training_tasks
WHERE task_order <= 0 OR duration_minutes <= 0
   OR repeat_number < 0 OR sets_number < 0;
SELECT id FROM health_reports
WHERE end_date < start_date
   OR physical_state_grade NOT BETWEEN 0 AND 10
   OR emotional_state_grade NOT BETWEEN 0 AND 10;
SELECT id FROM achievements WHERE place <= 0;
```

Якщо запит повернув проблемні рядки, спершу виправте дані (або допишіть
перетворення в міграцію, **поки вона ще не застосована**), а вже потім
переходьте далі.

## Крок 5. Застосувати міграції

```powershell
npx prisma migrate deploy
npx prisma generate
```

`migrate deploy` виконує лише ті міграції, яких ще немає в базі, по черзі.
Він нічого не скидає і не видаляє.

## Крок 6. Перевірити результат

```powershell
npx prisma migrate status
npm run dev
```

- `migrate status` не повинен показувати очікуваних міграцій. Три старі
  записи `not found locally` лишаються, і це нормально.
- `http://localhost:4000/health` повертає `{"status":"ok","database":"up"}`.
- На фронті працюють вхід і реєстрація.

## Якщо міграція впала

1. Не запускайте нічого іншого. Скопіюйте помилку й назву міграції.
2. Подивіться в базі, що з цієї міграції встигло застосуватися (таблиці,
   індекси, типи).
3. Далі один із двох варіантів:
   - **Зміни не застосувалися** (або ви їх відкотили вручну). Виправте
     дані чи SQL міграції, потім:
     ```powershell
     npx prisma migrate resolve --rolled-back <назва_міграції>
     npx prisma migrate deploy
     ```
   - **Зміни вже є в базі повністю** (наприклад, їх додали вручну раніше):
     ```powershell
     npx prisma migrate resolve --applied <назва_міграції>
     npx prisma migrate deploy
     ```

## Чого не робити з робочою базою

- `npx prisma migrate dev`. Йому потрібна `SHADOW_DATABASE_URL`, а
  побачивши розбіжність історії, він пропонує reset, тобто повне
  очищення бази.
- `npx prisma migrate reset` і `npx prisma db push --force-reset`
  видаляють усі дані.
- Не видаляйте й не редагуйте рядки в таблиці `_prisma_migrations`.
- Не змінюйте SQL міграції, яку вже застосовано до бази: Prisma звіряє
  контрольні суми і вважатиме історію зіпсованою.

## Коли ви самі змінюєте схему

1. Відредагуйте `prisma/schema.prisma`.
2. Створіть міграцію на окремій базі, а не на робочій. У `.env` задайте
   `SHADOW_DATABASE_URL` на окрему тимчасову гілку Neon, тоді:
   ```powershell
   npx prisma migrate dev --create-only --name опис_зміни
   ```
   `--create-only` лише створює файл міграції, не застосовуючи його.
3. Перечитайте згенерований SQL (крок 2). Якщо треба, допишіть
   перетворення даних.
4. Застосуйте міграцію до робочої бази за кроками 3–6 цієї інструкції.
