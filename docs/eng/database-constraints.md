# Database CHECK constraints

Prisma does not model CHECK constraints: for such tables `schema.prisma`
only keeps a `/// This table contains check constraints...` comment.
As a result the constraints lived in the running database only, and a
deployment from scratch produced a database without them.

Migration `20261207214500_check_constraints` adds them explicitly and
idempotently (a constraint that already exists under the same name is
not duplicated).

## List

| Table                  | Constraint                             | Rule                                                               |
| ---------------------- | -------------------------------------- | ------------------------------------------------------------------ |
| `championships`        | `championships_dates_check`            | `end_date >= start_date` (when both dates are set)                 |
| `health_reports`       | `health_reports_dates_check`           | `end_date >= start_date`                                           |
| `health_reports`       | `health_reports_physical_grade_check`  | physical state grade within 0–10                                   |
| `health_reports`       | `health_reports_emotional_grade_check` | emotional state grade within 0–10                                  |
| `training_plan_groups` | `training_plan_groups_dates_check`     | `end_date >= start_date`                                           |
| `training_plan_users`  | `training_plan_users_dates_check`      | `end_date >= start_date`                                           |
| `achievements`         | `achievements_place_check`             | `place > 0`                                                        |
| `training_tasks`       | `training_tasks_order_check`           | `task_order > 0`                                                   |
| `training_tasks`       | `training_tasks_duration_check`        | `duration_minutes > 0`                                             |
| `training_tasks`       | `training_tasks_repeat_check`          | `repeat_number >= 0`                                               |
| `training_tasks`       | `training_tasks_sets_check`            | `sets_number >= 0`                                                 |
| `users`                | `users_email_format_check`             | email contains `@` (full validation is done by the request schema) |

The bounds are deliberately no narrower than what the existing database
may hold: a constraint should reject clearly invalid data without
rejecting rows that are already stored.

## Reconciling with the running database

The constraints that actually exist can be listed with:

```sql
SELECT conrelid::regclass AS table_name,
       conname            AS constraint_name,
       pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE contype = 'c'
  AND connamespace = 'public'::regnamespace
ORDER BY table_name, constraint_name;
```

If the database has a constraint that is missing from the table above,
add it to the migration — otherwise it is lost on a fresh deployment.
