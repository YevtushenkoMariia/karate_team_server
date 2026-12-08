import { FastifyReply, FastifyRequest } from "fastify";
import { requireUser } from "../../shared";
import { ProfileService } from "./profile.service";
import {
  AssignCoachBody,
  CoachLinkParams,
  MemberProfileParams,
  UpdateProfileBody,
} from "./profile.schemas";

export class ProfileController {
  constructor(private readonly service: ProfileService) {}

  getProfile = async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.send(await this.service.getProfile(requireUser(request)));
  };

  getMemberProfile = async (
    request: FastifyRequest<{ Params: MemberProfileParams }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.getMemberProfile(
        requireUser(request),
        request.params.userId,
      ),
    );
  };

  updateProfile = async (
    request: FastifyRequest<{ Body: UpdateProfileBody }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.updateProfile(requireUser(request), request.body),
    );
  };

  assignCoach = async (
    request: FastifyRequest<{
      Params: MemberProfileParams;
      Body: AssignCoachBody;
    }>,
    reply: FastifyReply,
  ) => {
    await this.service.assignCoach(
      requireUser(request),
      request.params.userId,
      request.body.coachId,
    );
    return reply.status(204).send();
  };

  unassignCoach = async (
    request: FastifyRequest<{ Params: CoachLinkParams }>,
    reply: FastifyReply,
  ) => {
    await this.service.unassignCoach(
      requireUser(request),
      request.params.userId,
      request.params.coachId,
    );
    return reply.status(204).send();
  };
}
