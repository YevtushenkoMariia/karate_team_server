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
  findById(id: string): Promise<UserRecord | null>;
  create(data: CreateUserData): Promise<UserRecord>;
};

/** Активний refresh-токен у сховищі. */
export type RefreshTokenRecord = {
  id: string;
  userId: string;
};

/**
 * Сховище refresh-токенів. Сервіс працює лише з цим інтерфейсом,
 * тому реалізацію (SQL чи типізований клієнт) можна замінити.
 */
export type RefreshTokenStore = {
  create(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findActive(tokenHash: string): Promise<RefreshTokenRecord | null>;
  revoke(tokenHash: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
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
  /** Короткоживучий access-токен (15 хвилин за замовчуванням). */
  token: string;
  /** Довгоживучий refresh-токен: лежить у БД і може бути відкликаний. */
  refreshToken: string;
};

/** Відповідь на оновлення пари токенів. */
export type RefreshResult = {
  token: string;
  refreshToken: string;
};
