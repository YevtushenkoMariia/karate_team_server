-- CHECK-констрейнти, які існували лише в живій базі: ні в schema.prisma
-- (Prisma їх не моделює, лишає тільки коментар), ні в міграціях їх не було,
-- тому розгортання з нуля давало базу без цих перевірок.
--
-- Кожен констрейнт додається ідемпотентно: якщо на базі він уже є
-- (під цією назвою), міграція його не дублює.
--
-- Межі свідомо не вужчі за можливі в живій базі — констрейнт має
-- відсікати явно некоректні дані й не відкидати наявні рядки.
-- Перелік і зміст описані в docs/ukr/database-constraints.md.

CREATE OR REPLACE FUNCTION pg_temp.add_check(
  table_name text,
  constraint_name text,
  expression text
) RETURNS void AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = constraint_name
  ) THEN
    EXECUTE format(
      'ALTER TABLE %I ADD CONSTRAINT %I CHECK (%s)',
      table_name, constraint_name, expression
    );
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Період не може закінчуватися раніше, ніж починається.
SELECT pg_temp.add_check('championships', 'championships_dates_check',
  'end_date IS NULL OR start_date IS NULL OR end_date >= start_date');
SELECT pg_temp.add_check('health_reports', 'health_reports_dates_check',
  'end_date >= start_date');
SELECT pg_temp.add_check('training_plan_groups', 'training_plan_groups_dates_check',
  'end_date >= start_date');
SELECT pg_temp.add_check('training_plan_users', 'training_plan_users_dates_check',
  'end_date >= start_date');

-- Місце в змаганнях — додатне.
SELECT pg_temp.add_check('achievements', 'achievements_place_check',
  'place IS NULL OR place > 0');

-- Оцінки стану — у межах 0..10.
SELECT pg_temp.add_check('health_reports', 'health_reports_physical_grade_check',
  'physical_state_grade IS NULL OR (physical_state_grade >= 0 AND physical_state_grade <= 10)');
SELECT pg_temp.add_check('health_reports', 'health_reports_emotional_grade_check',
  'emotional_state_grade IS NULL OR (emotional_state_grade >= 0 AND emotional_state_grade <= 10)');

-- Кількісні поля завдання не можуть бути відʼємними.
SELECT pg_temp.add_check('training_tasks', 'training_tasks_order_check',
  'task_order > 0');
SELECT pg_temp.add_check('training_tasks', 'training_tasks_duration_check',
  'duration_minutes IS NULL OR duration_minutes > 0');
SELECT pg_temp.add_check('training_tasks', 'training_tasks_repeat_check',
  'repeat_number IS NULL OR repeat_number >= 0');
SELECT pg_temp.add_check('training_tasks', 'training_tasks_sets_check',
  'sets_number IS NULL OR sets_number >= 0');

-- Email мусить містити "@" (повну валідацію робить застосунок).
SELECT pg_temp.add_check('users', 'users_email_format_check',
  'position(''@'' in email) > 1');
