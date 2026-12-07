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

/** Формат помилки, який віддає error-handler. */
export const ErrorResponseSchema = Type.Object({
  statusCode: Type.Integer(),
  error: Type.String(),
  message: Type.String(),
});

/** Відповіді-помилки, які можна підмішувати у response-схему роуту. */
export const ERROR_RESPONSES = {
  400: ErrorResponseSchema,
  401: ErrorResponseSchema,
  403: ErrorResponseSchema,
  404: ErrorResponseSchema,
  409: ErrorResponseSchema,
  429: ErrorResponseSchema,
} as const;

/** Довідниковий запис (місто, клуб) у відповідях. */
export const PlaceSchema = Type.Object({
  id: Type.String({ format: "uuid" }),
  name: Type.String(),
});

export const UuidSchema = Type.String({ format: "uuid" });
