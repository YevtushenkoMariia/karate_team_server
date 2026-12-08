import Fastify from "fastify";
import { Type } from "@sinclair/typebox";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import type { AppConfig } from "./config";
import {
  authPlugin,
  createDb,
  errorHandler,
  EventBus,
  logger,
  type Db,
} from "./shared";
import { createIdentityModule } from "./modules/identity";
import { createLocationsModule } from "./modules/locations";
import { createMembersModule } from "./modules/members";
import { createGroupsModule } from "./modules/groups";
import { createTrainingModule } from "./modules/training";

// Composition root: the only place that knows about every module and wires
// their dependencies together.
export async function buildApp(
  config: AppConfig,
  db: Db = createDb(config.databaseUrl),
) {
  // Один логер на застосунок: Fastify пише через той самий pino-інстанс,
  // тому LOG_LEVEL і pino-pretty діють і на логи запитів.
  const app = Fastify({
    loggerInstance: logger,
  }).withTypeProvider<TypeBoxTypeProvider>();

  // Документація — лише поза production: на проді /docs відкривав
  // схему API всім охочим. Адреса сервера береться з env, а не хардкодиться.
  if (!config.isProduction) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: "Karate Team API",
          description:
            "API для управління спортсменами, тренерами та командами",
          version: "1.0.0",
        },
        servers: [{ url: config.publicUrl, description: config.nodeEnv }],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
              bearerFormat: "JWT",
            },
          },
        },
      },
    });
  }

  // Security-заголовки (CSP, nosniff, frameguard тощо).
  // contentSecurityPolicy вимикаємо лише там, де працює Swagger UI.
  await app.register(helmet, {
    contentSecurityPolicy: config.isProduction ? undefined : false,
  });

  await app.register(cors, {
    origin: config.corsOrigin,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  });

  await app.register(rateLimit, { global: false });

  if (!config.isProduction) {
    await app.register(swaggerUi, {
      routePrefix: "/docs",
      uiConfig: {
        docExpansion: "list",
        deepLinking: false,
      },
    });
  }

  // Health-check для оркестратора: 200 лише якщо БД відповідає.
  app.get(
    "/health",
    {
      schema: {
        description: "Перевірка стану сервера та підключення до БД",
        response: {
          200: Type.Object({
            status: Type.Literal("ok"),
            database: Type.Literal("up"),
          }),
          503: Type.Object({
            status: Type.Literal("error"),
            database: Type.Literal("down"),
          }),
        },
      },
    },
    async (_request, reply) => {
      try {
        await db.$queryRaw`SELECT 1`;
        return reply.send({ status: "ok", database: "up" } as const);
      } catch (error) {
        app.log.error({ err: error }, "Health check failed");
        return reply
          .status(503)
          .send({ status: "error", database: "down" } as const);
      }
    },
  );

  await app.register(authPlugin, { jwtSecret: config.jwtSecret });
  app.setErrorHandler(errorHandler);

  const events = new EventBus(logger);
  app.addHook("onClose", () => db.$disconnect());

  const locations = createLocationsModule({ db });
  const identity = createIdentityModule({
    db,
    events,
    jwtSecret: config.jwtSecret,
    jwtExpiresIn: config.jwtExpiresIn,
    refreshTtlDays: config.refreshTtlDays,
  });
  const members = createMembersModule({
    db,
    events,
    identity: identity.api,
    locations: locations.api,
  });
  const groups = createGroupsModule({ db, identity: identity.api });
  const training = createTrainingModule({ db, identity: identity.api });

  for (const module of [identity, members, groups, locations, training]) {
    await app.register(module.routes, { prefix: module.prefix });
  }

  return app;
}
