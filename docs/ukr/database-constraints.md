# CHECK-констрейнти бази

Prisma не моделює CHECK-констрейнти: у `schema.prisma` для таких
таблиць лишається лише коментар
`/// This table contains check constraints...`. Через це констрейнти
існували тільки в живій базі, а розгортання з нуля давало базу без них.

Міграція `20261207214500_check_constraints` додає їх явно й
ідемпотентно (якщо констрейнт із такою назвою вже є, він не
дублюється).

## Перелік

| Таблиця                | Констрейнт                             | Правило                                                 |
| ---------------------- | -------------------------------------- | ------------------------------------------------------- |
| `championships`        | `championships_dates_check`            | `end_date >= start_date` (коли обидві дати задані)      |
| `health_reports`       | `health_reports_dates_check`           | `end_date >= start_date`                                |
| `health_reports`       | `health_reports_physical_grade_check`  | оцінка фізичного стану в межах 0–10                     |
| `health_reports`       | `health_reports_emotional_grade_check` | оцінка емоційного стану в межах 0–10                    |
| `training_plan_groups` | `training_plan_groups_dates_check`     | `end_date >= start_date`                                |
| `training_plan_users`  | `training_plan_users_dates_check`      | `end_date >= start_date`                                |
| `achievements`         | `achievements_place_check`             | `place > 0`                                             |
| `training_tasks`       | `training_tasks_order_check`           | `task_order > 0`                                        |
| `training_tasks`       | `training_tasks_duration_check`        | `duration_minutes > 0`                                  |
| `training_tasks`       | `training_tasks_repeat_check`          | `repeat_number >= 0`                                    |
| `training_tasks`       | `training_tasks_sets_check`            | `sets_number >= 0`                                      |
| `users`                | `users_email_format_check`             | email містить `@` (повну перевірку робить схема запиту) |

Межі свідомо не вужчі за ті, що можуть бути в наявній базі: констрейнт
має відсікати явно некоректні дані й не відкидати вже збережені рядки.

## Як звірити з живою базою

Констрейнти, які реально є на базі, видно так:

```sql
SELECT conrelid::regclass AS table_name,
       conname            AS constraint_name,
       pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'c'
  AND connamespace = 'public'::regnamespace
ORDER BY table_name, constraint_name;
```

Якщо на базі є констрейнт, якого немає в таблиці вище, його треба
додати в міграцію — інакше він загубиться при розгортанні з нуля.
Якщо назви відрізняються, міграція додасть свій констрейнт поряд;
тоді зручніше перейменувати наявний під назву з міграції.
