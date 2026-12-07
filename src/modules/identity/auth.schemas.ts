import { Static, Type } from "@sinclair/typebox";
import { RegistrationRoleSchema } from "../../shared/api/schemas";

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

export type RegisterBody = Static<typeof RegisterBody>;
export type LoginBody = Static<typeof LoginBody>;
