import { Type } from "@sinclair/typebox";

import { role_type } from "../../../generated/prisma/client";
import { authorize, type AppModule, type Db } from "../../shared";
import { MODULE_PREFIXES } from "../../shared/api/endpoints";
import { ERROR_RESPONSES, PaginationQuery } from "../../shared/api/schemas";
import type { IdentityApi } from "../identity";

import { GroupsController } from "./groups.controller";
import { GroupsRepository } from "./groups.repository";
import {
  CreateGroupBody,
  GroupDetailsResponse,
  GroupListResponse,
  GroupMembersResponse,
  GroupParams,
  JoinGroupBody,
  MemberParams,
  UpdateGroupBody,
} from "./groups.schemas";
import { GroupsService } from "./groups.service";

type Deps = {
  db: Db;
  identity: IdentityApi;
};

export function createGroupsModule(deps: Deps): AppModule {
  const service = new GroupsService(
    new GroupsRepository(deps.db),
    deps.identity,
  );
  const controller = new GroupsController(service);

  return {
    name: "groups",
    prefix: MODULE_PREFIXES.groups,
    routes: async (fastify) => {
      // requireSelf більше не потрібен: id користувача не приходить
      // у шляху, його бере з токена контролер.
      const onRequest = [
        fastify.authenticate,
        authorize(role_type.ADMIN, role_type.COACH, role_type.SPORTSMAN),
      ];
      const security = [{ bearerAuth: [] }];
      const noContent = { 204: Type.Null(), ...ERROR_RESPONSES };

      fastify.get("/", {
        schema: {
          querystring: PaginationQuery,
          security,
          response: { 200: GroupListResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.getUserGroups,
      });

      fastify.post("/", {
        schema: {
          body: CreateGroupBody,
          security,
          response: { 201: GroupDetailsResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.createGroup,
      });

      fastify.post("/join", {
        schema: {
          body: JoinGroupBody,
          security,
          response: { 200: GroupDetailsResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.joinGroup,
      });

      fastify.get("/:groupId", {
        schema: {
          params: GroupParams,
          security,
          response: { 200: GroupDetailsResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.getGroup,
      });

      fastify.get("/:groupId/members", {
        schema: {
          params: GroupParams,
          querystring: PaginationQuery,
          security,
          response: { 200: GroupMembersResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.getGroupMembers,
      });

      fastify.put("/:groupId", {
        schema: {
          params: GroupParams,
          body: UpdateGroupBody,
          security,
          response: { 200: GroupDetailsResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.updateGroup,
      });

      fastify.delete("/:groupId", {
        schema: { params: GroupParams, security, response: noContent },
        onRequest,
        handler: controller.deleteGroup,
      });

      fastify.delete("/:groupId/members/:memberId", {
        schema: { params: MemberParams, security, response: noContent },
        onRequest,
        handler: controller.removeMember,
      });
    },
  };
}
