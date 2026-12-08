import bcrypt from "bcryptjs";
import * as jwt from "jsonwebtoken";
import { user_status_type } from "../../generated/prisma/client";
import {
  BadRequestError,
  ConflictError,
  type DbClient,
  EventBus,
  ForbiddenError,
  JwtUser,
  logger,
  UnauthorizedError,
} from "../../shared";
import type {
  AuthResult,
  AuthUserDto,
  AuthUserStore,
  RefreshResult,
  RefreshTokenStore,
  UserRecord,
} from "./identity.types";
import {
  createRefreshToken,
  hashRefreshToken,
} from "./refresh-tokens.repository";
import { UserRegistered } from "./identity.events";
import { LoginBody, RegisterBody } from "./auth.schemas";

function toAuthUser(user: UserRecord): AuthUserDto {
  return {
    id: user.id,
    name: user.name,
    surname: user.surname,
    email: user.email,
    role: user.role,
  };
}

/**
 * Реєстрація — одна транзакція: рядок користувача і реакції на
 * UserRegistered (профіль спортсмена чи тренера) або зберігаються
 * разом, або не зберігаються взагалі.
 */
export type RegistrationUnitOfWork = {
  users: AuthUserStore;
  tx: DbClient;
};

export type RegistrationRunner = <T>(
  operation: (uow: RegistrationUnitOfWork) => Promise<T>,
) => Promise<T>;

type TokenOptions = {
  secret: string;
  /** Строк життя access-токена, напр. "15m". */
  expiresIn: string;
  /** Скільки днів живе refresh-токен. */
  refreshTtlDays: number;
};

export class AuthService {
  constructor(
    private readonly users: AuthUserStore,
    private readonly refreshTokens: RefreshTokenStore,
    private readonly events: EventBus,
    private readonly tokenOptions: TokenOptions,
    private readonly runRegistration: RegistrationRunner,
  ) {}

  async register(data: RegisterBody): Promise<AuthResult> {
    if (data.password !== data.confirmPassword) {
      throw new BadRequestError("Passwords do not match");
    }

    if (await this.users.findByEmail(data.email)) {
      throw new ConflictError("User already exists");
    }

    const password = await bcrypt.hash(data.password, 12);

    // Підписники UserRegistered працюють у цій же транзакції: якщо
    // створення профілю впаде, користувач теж не збережеться — інакше
    // в базі лишався акаунт, яким неможливо користуватися.
    const user = await this.runRegistration(async ({ users, tx }) => {
      const created = await users.create({
        name: data.name,
        surname: data.surname,
        email: data.email,
        password,
        role: data.role,
      });

      await this.events.publishInTransaction(
        UserRegistered,
        { userId: created.id, role: created.role },
        tx,
      );

      return created;
    });

    logger.info({ userId: user.id }, "User registered successfully");

    return this.issueTokens(user);
  }

  async login(data: LoginBody): Promise<AuthResult> {
    const user = await this.users.findByEmail(data.email);
    const isPasswordValid =
      user !== null && (await bcrypt.compare(data.password, user.password));

    // Same answer for unknown email and wrong password, so the endpoint
    // does not reveal which emails are registered.
    if (!user || !isPasswordValid) {
      throw new UnauthorizedError("Invalid email or password");
    }

    // Заблокований акаунт не входить, навіть із правильним паролем.
    // Статус VERIFYING і поле email_verified логін не блокують:
    // верифікації email у застосунку поки немає, тому новий користувач
    // створюється вже активним (міграція user_status_default_active),
    // а ці поля лишаються під майбутній потік верифікації.
    if (user.status === user_status_type.BLOCKED) {
      throw new ForbiddenError("Account is blocked");
    }

    logger.info({ userId: user.id }, "User logged in successfully");

    return this.issueTokens(user);
  }

  /**
   * Оновлення пари токенів із ротацією: старий refresh одразу
   * відкликається, тому повторно використати його не вийде.
   */
  async refresh(refreshToken: string): Promise<RefreshResult> {
    const tokenHash = hashRefreshToken(refreshToken);
    const stored = await this.refreshTokens.findActive(tokenHash);

    if (!stored) {
      throw new UnauthorizedError("Invalid or expired refresh token");
    }

    await this.refreshTokens.revoke(tokenHash);

    const user = await this.users.findById(stored.userId);
    if (!user) {
      throw new UnauthorizedError("Invalid or expired refresh token");
    }

    const { token, refreshToken: nextRefreshToken } =
      await this.issueTokens(user);

    return { token, refreshToken: nextRefreshToken };
  }

  /** Вихід: відкликаємо саме цей refresh-токен. */
  async logout(refreshToken: string): Promise<void> {
    await this.refreshTokens.revoke(hashRefreshToken(refreshToken));
  }

  private async issueTokens(user: UserRecord): Promise<AuthResult> {
    const { token: refreshToken, hash } = createRefreshToken();
    const expiresAt = new Date(
      Date.now() + this.tokenOptions.refreshTtlDays * 24 * 60 * 60 * 1000,
    );

    await this.refreshTokens.create(user.id, hash, expiresAt);

    return {
      user: toAuthUser(user),
      token: this.signToken(user),
      refreshToken,
    };
  }

  private signToken(user: Pick<UserRecord, "id" | "email" | "role">): string {
    const payload: JwtUser = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    return jwt.sign(payload, this.tokenOptions.secret, {
      expiresIn: this.tokenOptions.expiresIn as jwt.SignOptions["expiresIn"],
    });
  }
}
