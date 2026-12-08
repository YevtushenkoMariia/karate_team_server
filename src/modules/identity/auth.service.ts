import bcrypt from "bcryptjs";
import * as jwt from "jsonwebtoken";
import { user_status_type } from "../../../generated/prisma/client";
import {
  BadRequestError,
  ConflictError,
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
  UserRecord,
} from "./identity.types";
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

type TokenOptions = {
  secret: string;
  expiresIn: string;
};

export class AuthService {
  constructor(
    private readonly users: AuthUserStore,
    private readonly events: EventBus,
    private readonly tokenOptions: TokenOptions,
  ) {}

  async register(data: RegisterBody): Promise<AuthResult> {
    if (data.password !== data.confirmPassword) {
      throw new BadRequestError("Passwords do not match");
    }

    if (await this.users.findByEmail(data.email)) {
      throw new ConflictError("User already exists");
    }

    const user = await this.users.create({
      name: data.name,
      surname: data.surname,
      email: data.email,
      password: await bcrypt.hash(data.password, 12),
      role: data.role,
    });

    await this.events.publish(UserRegistered, {
      userId: user.id,
      role: user.role,
    });

    logger.info({ userId: user.id }, "User registered successfully");

    return { user: toAuthUser(user), token: this.signToken(user) };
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

    return { user: toAuthUser(user), token: this.signToken(user) };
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
