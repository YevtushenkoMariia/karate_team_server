import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { FastifyInstance, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import * as jwt from "jsonwebtoken";
import { role_type } from "../../../generated/prisma/client";
import { ForbiddenError, UnauthorizedError } from "../errors";

/**
 * Payload токена після verify — це `any`, тому перевіряємо його
 * схемою: інакше токен із чужою структурою (або з роллю, якої немає)
 * пройшов би далі в код як валідний користувач.
 */
const JwtUserSchema = Type.Object({
  id: Type.String({ minLength: 1 }),
  email: Type.String({ minLength: 1 }),
  role: Type.Enum(role_type),
});

export type JwtUser = {
  id: string;
  email: string;
  role: role_type;
};

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest) => Promise<void>;
  }

  interface FastifyRequest {
    /**
     * Заповнюється лише хуком authenticate, тому на публічних роутах
     * його немає. У захищених обробниках беріть через requireUser().
     */
    user?: JwtUser;
  }
}

type AuthPluginOptions = {
  jwtSecret: string;
};

async function authPlugin(
  fastify: FastifyInstance,
  options: AuthPluginOptions,
) {
  fastify.decorate("authenticate", async (request: FastifyRequest) => {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedError();
    }

    const token = header.slice("Bearer ".length);
    let payload: unknown;

    try {
      payload = jwt.verify(token, options.jwtSecret);
    } catch {
      throw new UnauthorizedError("Invalid or expired token");
    }

    if (!Value.Check(JwtUserSchema, payload)) {
      throw new UnauthorizedError("Invalid token payload");
    }

    request.user = payload;
  });
}

/**
 * Користувач захищеного роуту. Якщо роут забули провести через
 * fastify.authenticate, це 401, а не падіння на undefined.
 */
export function requireUser(request: FastifyRequest): JwtUser {
  if (!request.user) {
    throw new UnauthorizedError();
  }

  return request.user;
}

export function authorize(...roles: role_type[]) {
  return async (request: FastifyRequest) => {
    if (!request.user) {
      throw new UnauthorizedError();
    }

    if (!roles.includes(request.user.role)) {
      throw new ForbiddenError();
    }
  };
}

export default fp<AuthPluginOptions>(authPlugin);
