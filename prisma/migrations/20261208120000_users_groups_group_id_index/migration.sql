-- Складений PK (user_id, group_id) не допомагає вибірці учасників
-- конкретної групи та підрахунку _count, бо починається з user_id.
CREATE INDEX IF NOT EXISTS "idx_users_groups_group_id" ON "users_groups"("group_id");
