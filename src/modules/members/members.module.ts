import { role_type } from "../../generated/prisma/client";
import {
  authorize,
  runInTransaction,
  type AppModule,
  type Db,
  type EventBus,
} from "../../shared";
import { UserRegistered, type IdentityApi } from "../identity";
import type { LocationsApi } from "../locations";
import { SportsmenRepository } from "./sportsmen.repository";
import { CoachesRepository } from "./coaches.repository";
import {
  ProfileService,
  type ProfileTransactionRunner,
  type ProfileUnitOfWork,
} from "./profile.service";
import { ProfileController } from "./profile.controller";
import {
  AssignCoachBody,
  CoachLinkParams,
  MemberProfileParams,
  MemberProfileResponse,
  UpdateProfileBody,
} from "./profile.schemas";
import { MODULE_PREFIXES } from "../../shared/api/endpoints";
import { ERROR_RESPONSES } from "../../shared/api/schemas";
import { Type } from "@sinclair/typebox";

type Deps = {
  db: Db;
  events: EventBus;
  identity: IdentityApi;
  locations: LocationsApi;
};

export function createMembersModule(deps: Deps): AppModule {
  const sportsmen = new SportsmenRepository(deps.db);
  const coaches = new CoachesRepository(deps.db);
  const rootUnitOfWork: ProfileUnitOfWork = {
    identity: deps.identity,
    locations: deps.locations,
    sportsmen,
    coaches,
  };

  const runProfileTransaction: ProfileTransactionRunner = (operation) =>
    runInTransaction(deps.db, (tx) =>
      operation({
        identity: deps.identity.withTransaction(tx),
        locations: deps.locations.withTransaction(tx),
        sportsmen: new SportsmenRepository(tx),
        coaches: new CoachesRepository(tx),
      }),
    );

  const profileService = new ProfileService(
    rootUnitOfWork,
    runProfileTransaction,
  );
  const controller = new ProfileController(profileService);

  // Every coach / sportsman account gets its member record right after
  // sign-up — у тій самій транзакції, що й сам користувач: акаунт без
  // профілю зламав би всі наступні запити до /me/profile.
  deps.events.subscribeInTransaction(
    UserRegistered,
    async ({ userId, role }, tx) => {
      if (role === role_type.COACH) {
        await new CoachesRepository(tx).ensureExists(userId);
      } else if (role === role_type.SPORTSMAN) {
        await new SportsmenRepository(tx).ensureExists(userId);
      }
    },
  );

  return {
    name: "members",
    prefix: MODULE_PREFIXES.members,
    routes: async (fastify) => {
      const anyRole = authorize(
        role_type.ADMIN,
        role_type.COACH,
        role_type.SPORTSMAN,
      );

      fastify.get("/me/profile", {
        schema: {
          security: [{ bearerAuth: [] }],
          response: { 200: MemberProfileResponse, ...ERROR_RESPONSES },
        },
        onRequest: [fastify.authenticate, anyRole],
        handler: controller.getProfile,
      });

      fastify.get("/members/:userId/profile", {
        schema: {
          params: MemberProfileParams,
          security: [{ bearerAuth: [] }],
          response: { 200: MemberProfileResponse, ...ERROR_RESPONSES },
        },
        onRequest: [fastify.authenticate, anyRole],
        handler: controller.getMemberProfile,
      });

      // Зв'язок тренер ↔ спортсмен: призначити й зняти.
      const noContent = { 204: Type.Null(), ...ERROR_RESPONSES };

      fastify.post("/members/:userId/coaches", {
        schema: {
          params: MemberProfileParams,
          body: AssignCoachBody,
          security: [{ bearerAuth: [] }],
          response: noContent,
        },
        onRequest: [fastify.authenticate, anyRole],
        handler: controller.assignCoach,
      });

      fastify.delete("/members/:userId/coaches/:coachId", {
        schema: {
          params: CoachLinkParams,
          security: [{ bearerAuth: [] }],
          response: noContent,
        },
        onRequest: [fastify.authenticate, anyRole],
        handler: controller.unassignCoach,
      });

      fastify.patch("/me/profile", {
        schema: {
          body: UpdateProfileBody,
          security: [{ bearerAuth: [] }],
          response: { 200: MemberProfileResponse, ...ERROR_RESPONSES },
        },
        onRequest: [fastify.authenticate, anyRole],
        handler: controller.updateProfile,
      });
    },
  };
}
