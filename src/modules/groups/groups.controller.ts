import { FastifyReply, FastifyRequest } from "fastify";

import { requireUser } from "../../shared";
import { toPage, type PaginationQuery } from "../../shared/api/schemas";

import { GroupsService } from "./groups.service";
import {
  CreateGroupBody,
  GroupParams,
  JoinGroupBody,
  MemberParams,
  UpdateGroupBody,
} from "./groups.schemas";

/**
 * Хто саме робить запит, контролер бере з токена: ні id, ні роль
 * більше не приходять зі шляху чи query.
 */
export class GroupsController {
  constructor(private readonly service: GroupsService) {}

  getUserGroups = async (
    request: FastifyRequest<{ Querystring: PaginationQuery }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.getUserGroups(
        requireUser(request).id,
        toPage(request.query),
      ),
    );
  };

  getGroup = async (
    request: FastifyRequest<{ Params: GroupParams }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.getGroup(
        requireUser(request).id,
        request.params.groupId,
      ),
    );
  };

  joinGroup = async (
    request: FastifyRequest<{ Body: JoinGroupBody }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.joinGroup(
        requireUser(request).id,
        request.body.groupCode,
      ),
    );
  };

  getGroupMembers = async (
    request: FastifyRequest<{
      Params: GroupParams;
      Querystring: PaginationQuery;
    }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.getGroupMembers(
        requireUser(request).id,
        request.params.groupId,
        toPage(request.query),
      ),
    );
  };

  createGroup = async (
    request: FastifyRequest<{ Body: CreateGroupBody }>,
    reply: FastifyReply,
  ) => {
    return reply
      .status(201)
      .send(
        await this.service.createGroup(requireUser(request).id, request.body),
      );
  };

  updateGroup = async (
    request: FastifyRequest<{ Params: GroupParams; Body: UpdateGroupBody }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.updateGroup(
        requireUser(request).id,
        request.params.groupId,
        request.body,
      ),
    );
  };

  deleteGroup = async (
    request: FastifyRequest<{ Params: GroupParams }>,
    reply: FastifyReply,
  ) => {
    await this.service.deleteGroup(
      requireUser(request).id,
      request.params.groupId,
    );
    return reply.status(204).send();
  };

  removeMember = async (
    request: FastifyRequest<{ Params: MemberParams }>,
    reply: FastifyReply,
  ) => {
    await this.service.removeMember(
      requireUser(request).id,
      request.params.groupId,
      request.params.memberId,
    );
    return reply.status(204).send();
  };
}
