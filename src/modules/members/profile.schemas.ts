import { Static, Type } from "@sinclair/typebox";
import {
  gender_type,
  karate_level_type,
  sportsman_role_type,
} from "../../../generated/prisma/client";

import { PlaceSchema, UuidSchema } from "../../shared/api/schemas";

export const MemberProfileParams = Type.Object({
  userId: UuidSchema,
});

/**
 * Обмеження відповідають колонкам у БД (VarChar) і enum-ам, тому
 * задовге чи неправильне значення відсікається схемою, а не
 * падає помилкою Postgres у сервісі.
 * Для city та club `null` означає «очистити поле».
 */
export const UpdateProfileBody = Type.Object({
  name: Type.Optional(Type.String({ minLength: 1, maxLength: 60 })),
  surname: Type.Optional(Type.String({ minLength: 1, maxLength: 60 })),
  email: Type.Optional(
    Type.String({ format: "email", minLength: 3, maxLength: 255 }),
  ),
  gender: Type.Optional(Type.Enum(gender_type)),
  phone_number: Type.Optional(
    Type.String({ minLength: 3, maxLength: 20, pattern: "^[0-9+()\\s-]+$" }),
  ),
  birth_date: Type.Optional(Type.String({ format: "date" })),
  city: Type.Optional(
    Type.Union([Type.String({ minLength: 1, maxLength: 100 }), Type.Null()]),
  ),
  club: Type.Optional(
    Type.Union([Type.String({ minLength: 1, maxLength: 100 }), Type.Null()]),
  ),
  karate_level: Type.Optional(Type.Enum(karate_level_type)),
  position: Type.Optional(Type.String({ maxLength: 100 })),
  specialization: Type.Optional(Type.String({ maxLength: 100 })),
  status: Type.Optional(Type.Enum(sportsman_role_type)),
});

/**
 * Схема відповіді профілю. Варіанти описані плоскими об'єктами
 * (без allOf), щоб fast-json-stringify міг вибрати потрібний
 * за дискримінатором role і відсікти зайві поля.
 */
const identityProperties = {
  id: UuidSchema,
  name: Type.String(),
  surname: Type.String(),
  email: Type.String(),
  gender: Type.Union([Type.Enum(gender_type), Type.Null()]),
  phone_number: Type.Union([Type.String(), Type.Null()]),
  birth_date: Type.Union([Type.String({ format: "date-time" }), Type.Null()]),
};

const memberProperties = {
  karate_level: Type.Union([Type.Enum(karate_level_type), Type.Null()]),
  city: Type.Union([PlaceSchema, Type.Null()]),
  club: Type.Union([PlaceSchema, Type.Null()]),
};

const AdminProfileResponse = Type.Object({
  ...identityProperties,
  role: Type.Literal("ADMIN"),
});

const CoachProfileResponse = Type.Object({
  ...identityProperties,
  ...memberProperties,
  role: Type.Literal("COACH"),
  position: Type.Union([Type.String(), Type.Null()]),
  specialization: Type.Union([Type.String(), Type.Null()]),
});

const SportsmanProfileResponse = Type.Object({
  ...identityProperties,
  ...memberProperties,
  role: Type.Literal("SPORTSMAN"),
  status: Type.Union([Type.Enum(sportsman_role_type), Type.Null()]),
  // Спортсмен може мати кількох тренерів.
  coaches: Type.Array(
    Type.Object({
      id: UuidSchema,
      name: Type.String(),
      surname: Type.String(),
    }),
  ),
});

export const MemberProfileResponse = Type.Union([
  AdminProfileResponse,
  CoachProfileResponse,
  SportsmanProfileResponse,
]);

/** Призначення тренера спортсмену. */
export const AssignCoachBody = Type.Object({
  coachId: UuidSchema,
});

export const CoachLinkParams = Type.Object({
  userId: UuidSchema,
  coachId: UuidSchema,
});

export type AssignCoachBody = Static<typeof AssignCoachBody>;
export type CoachLinkParams = Static<typeof CoachLinkParams>;
export type MemberProfileResponse = Static<typeof MemberProfileResponse>;
export type MemberProfileParams = Static<typeof MemberProfileParams>;
export type UpdateProfileBody = Static<typeof UpdateProfileBody>;
