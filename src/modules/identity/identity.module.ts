import {
  runInTransaction,
  type AppModule,
  type Db,
  type EventBus,
} from "../../shared";
import { RefreshTokensRepository } from "./refresh-tokens.repository";
import { UsersRepository } from "./users.repository";
import { AuthService, type RegistrationRunner } from "./auth.service";
import { AuthController } from "./auth.controller";
import {
  AuthResponse,
  LoginBody,
  RefreshBody,
  RefreshResponse,
  RegisterBody,
} from "./auth.schemas";
import { createIdentityApi, IdentityApi } from "./identity.api";
import { MODULE_PREFIXES } from "../../shared/api/endpoints";
import { Type } from "@sinclair/typebox";

import { ERROR_RESPONSES } from "../../shared/api/schemas";

type Deps = {
  db: Db;
  events: EventBus;
  jwtSecret: string;
  jwtExpiresIn: string;
  refreshTtlDays: number;
};

export function createIdentityModule(
  deps: Deps,
): AppModule & { api: IdentityApi } {
  const users = new UsersRepository(deps.db);
  const refreshTokens = new RefreshTokensRepository(deps.db);
  // Реєстрація йде в транзакції: репозиторій користувачів перев'язується
  // на tx, і та сама tx дістається підписникам UserRegistered.
  const runRegistration: RegistrationRunner = (operation) =>
    runInTransaction(deps.db, (tx) =>
      operation({ users: new UsersRepository(tx), tx }),
    );

  const authService = new AuthService(
    users,
    refreshTokens,
    deps.events,
    {
      secret: deps.jwtSecret,
      expiresIn: deps.jwtExpiresIn,
      refreshTtlDays: deps.refreshTtlDays,
    },
    runRegistration,
  );
  const controller = new AuthController(authService);

  return {
    name: "identity",
    prefix: MODULE_PREFIXES.identity,
    api: createIdentityApi(users),
    routes: async (fastify) => {
      fastify.post("/register", {
        schema: {
          body: RegisterBody,
          response: { 201: AuthResponse, ...ERROR_RESPONSES },
        },
        config: {
          rateLimit: { max: 3, timeWindow: "1 hour" },
        },
        handler: controller.register,
      });

      fastify.post("/login", {
        schema: {
          body: LoginBody,
          response: { 200: AuthResponse, ...ERROR_RESPONSES },
        },
        config: {
          rateLimit: { max: 5, timeWindow: "15 minutes" },
        },
        handler: controller.login,
      });

      // Оновлення пари токенів і вихід. Ліміт мʼякший за логін:
      // це регулярні запити живого клієнта.
      fastify.post("/refresh", {
        schema: {
          body: RefreshBody,
          response: { 200: RefreshResponse, ...ERROR_RESPONSES },
        },
        config: {
          rateLimit: { max: 60, timeWindow: "15 minutes" },
        },
        handler: controller.refresh,
      });

      fastify.post("/logout", {
        schema: {
          body: RefreshBody,
          response: { 204: Type.Null(), ...ERROR_RESPONSES },
        },
        handler: controller.logout,
      });
    },
  };
}
