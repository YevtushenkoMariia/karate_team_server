import type { AppModule, Db, EventBus } from "../../shared";
import { UsersRepository } from "./users.repository";
import { AuthService } from "./auth.service";
import { AuthController } from "./auth.controller";
import { AuthResponse, LoginBody, RegisterBody } from "./auth.schemas";
import { createIdentityApi, IdentityApi } from "./identity.api";
import { MODULE_PREFIXES } from "../../shared/api/endpoints";
import { ERROR_RESPONSES } from "../../shared/api/schemas";

type Deps = {
  db: Db;
  events: EventBus;
  jwtSecret: string;
  jwtExpiresIn: string;
};

export function createIdentityModule(
  deps: Deps,
): AppModule & { api: IdentityApi } {
  const users = new UsersRepository(deps.db);
  const authService = new AuthService(users, deps.events, {
    secret: deps.jwtSecret,
    expiresIn: deps.jwtExpiresIn,
  });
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
    },
  };
}
