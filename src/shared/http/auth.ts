import { FastifyInstance, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import * as jwt from "jsonwebtoken";
import { role_type } from "../../../generated/prisma/client";
import { ForbiddenError, UnauthorizedError } from "../errors";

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
    try {
      request.user = jwt.verify(token, options.jwtSecret) as JwtUser;
    } catch {
      throw new UnauthorizedError("Invalid or expired token");
    }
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
