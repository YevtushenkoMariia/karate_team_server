import { Static, Type } from "@sinclair/typebox";
import {
  RegistrationRoleSchema,
  RoleSchema,
  UuidSchema,
} from "../../shared/api/schemas";

export const RegisterBody = Type.Object({
  role: RegistrationRoleSchema,
  name: Type.String({ minLength: 1 }),
  surname: Type.String({ minLength: 1 }),
  email: Type.String({ format: "email" }),
  password: Type.String({ minLength: 8 }),
  confirmPassword: Type.String({ minLength: 8 }),
});

export const LoginBody = Type.Object({
  email: Type.String({ format: "email" }),
  password: Type.String({ minLength: 8 }),
});

export const RefreshBody = Type.Object({
  refreshToken: Type.String({ minLength: 1, maxLength: 200 }),
});

/** Відповідь /refresh: нова пара токенів. */
export const RefreshResponse = Type.Object({
  token: Type.String(),
  refreshToken: Type.String(),
});

/** Відповідь /register і /login: лише потрібні клієнту поля. */
export const AuthResponse = Type.Object({
  user: Type.Object({
    id: UuidSchema,
    name: Type.String(),
    surname: Type.String(),
    email: Type.String(),
    role: RoleSchema,
  }),
  token: Type.String(),
  refreshToken: Type.String(),
});

export type RefreshBody = Static<typeof RefreshBody>;
export type RefreshResponse = Static<typeof RefreshResponse>;
export type AuthResponse = Static<typeof AuthResponse>;
export type RegisterBody = Static<typeof RegisterBody>;
export type LoginBody = Static<typeof LoginBody>;
