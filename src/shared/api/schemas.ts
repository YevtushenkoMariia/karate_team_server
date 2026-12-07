import { Type } from "@sinclair/typebox";
import { role_type } from "../../../generated/prisma/client";

/**
 * Спільні схеми, щоб перелік ролей не дублювався рядковими літералами
 * у кожному модулі й не розходився з enum role_type у БД.
 */
export const RoleSchema = Type.Enum(role_type);

/**
 * Ролі, доступні при публічній реєстрації: ADMIN сюди не входить,
 * інакше будь-хто міг би зареєструватися адміністратором.
 * Адмінів створює seed або вже наявний адмін.
 */
export const RegistrationRoleSchema = Type.Union([
  Type.Literal(role_type.COACH),
  Type.Literal(role_type.SPORTSMAN),
]);
