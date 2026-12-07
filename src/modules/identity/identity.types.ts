import type {
  gender_type,
  role_type,
  user_status_type,
} from "../../../generated/prisma/client";

export type UserSummary = {
  id: string;
  name: string;
  surname: string;
  email: string;
  role: role_type;
  gender: gender_type | null;
  phone_number: string | null;
  birth_date: Date | null;
};

export type UserRecord = UserSummary & {
  password: string;
  status: user_status_type;
  created_at: Date;
  updated_at: Date;
  email_verified: boolean;
};

export type CreateUserData = {
  name: string;
  surname: string;
  email: string;
  password: string;
  role: role_type;
};

export type UpdateUserData = {
  name?: string;
  surname?: string;
  email?: string;
  gender?: gender_type;
  phone_number?: string;
  birth_date?: Date;
};

export type AuthUserStore = {
  findByEmail(email: string): Promise<UserRecord | null>;
  create(data: CreateUserData): Promise<UserRecord>;
};

/** Користувач у відповіді auth: лише те, що потрібно клієнту. */
export type AuthUserDto = Pick<
  UserRecord,
  "id" | "name" | "surname" | "email" | "role"
>;

/**
 * Єдиний формат відповіді auth. Полів success і code більше немає:
 * успіх позначає HTTP-статус, а помилки приходять у форматі
 * error-handler (statusCode, error, message), як і в решти ендпоінтів.
 */
export type AuthResult = {
  user: AuthUserDto;
  token: string;
};
