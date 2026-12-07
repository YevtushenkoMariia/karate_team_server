import { Static, Type } from "@sinclair/typebox";
import {
  gender_type,
  karate_level_type,
  sportsman_role_type,
} from "../../../generated/prisma/client";

export const MemberProfileParams = Type.Object({
  userId: Type.String({ format: "uuid" }),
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

export type MemberProfileParams = Static<typeof MemberProfileParams>;
export type UpdateProfileBody = Static<typeof UpdateProfileBody>;
