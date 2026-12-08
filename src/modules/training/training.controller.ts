import { FastifyReply, FastifyRequest } from "fastify";

import { requireUser } from "../../shared";
import { toPage, type PaginationQuery } from "../../shared/api/schemas";

import type {
  AssignPlanBody,
  CreatePlanBody,
  CreateTaskBody,
  PlanParams,
  PlanUserParams,
  ReportTaskBody,
  TaskParams,
  UpdatePlanBody,
  UpdateTaskBody,
} from "./training.schemas";
import { TrainingService } from "./training.service";

export class TrainingController {
  constructor(private readonly service: TrainingService) {}

  listCategories = async (
    request: FastifyRequest<{ Querystring: PaginationQuery }>,
    reply: FastifyReply,
  ) => {
    return reply.send(await this.service.listCategories(toPage(request.query)));
  };

  listPlans = async (
    request: FastifyRequest<{ Querystring: PaginationQuery }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.listPlans(requireUser(request), toPage(request.query)),
    );
  };

  createPlan = async (
    request: FastifyRequest<{ Body: CreatePlanBody }>,
    reply: FastifyReply,
  ) => {
    return reply
      .status(201)
      .send(await this.service.createPlan(requireUser(request), request.body));
  };

  getPlan = async (
    request: FastifyRequest<{ Params: PlanParams }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.getPlan(requireUser(request), request.params.planId),
    );
  };

  updatePlan = async (
    request: FastifyRequest<{ Params: PlanParams; Body: UpdatePlanBody }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.updatePlan(
        requireUser(request),
        request.params.planId,
        request.body,
      ),
    );
  };

  deletePlan = async (
    request: FastifyRequest<{ Params: PlanParams }>,
    reply: FastifyReply,
  ) => {
    await this.service.deletePlan(requireUser(request), request.params.planId);
    return reply.status(204).send();
  };

  addTask = async (
    request: FastifyRequest<{ Params: PlanParams; Body: CreateTaskBody }>,
    reply: FastifyReply,
  ) => {
    return reply
      .status(201)
      .send(
        await this.service.addTask(
          requireUser(request),
          request.params.planId,
          request.body,
        ),
      );
  };

  updateTask = async (
    request: FastifyRequest<{ Params: TaskParams; Body: UpdateTaskBody }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.updateTask(
        requireUser(request),
        request.params.taskId,
        request.body,
      ),
    );
  };

  deleteTask = async (
    request: FastifyRequest<{ Params: TaskParams }>,
    reply: FastifyReply,
  ) => {
    await this.service.deleteTask(requireUser(request), request.params.taskId);
    return reply.status(204).send();
  };

  assignPlan = async (
    request: FastifyRequest<{ Params: PlanParams; Body: AssignPlanBody }>,
    reply: FastifyReply,
  ) => {
    await this.service.assignPlan(requireUser(request), request.params.planId, {
      userId: request.body.userId,
      startDate: request.body.start_date,
      endDate: request.body.end_date,
    });
    return reply.status(204).send();
  };

  unassignPlan = async (
    request: FastifyRequest<{ Params: PlanUserParams }>,
    reply: FastifyReply,
  ) => {
    await this.service.unassignPlan(
      requireUser(request),
      request.params.planId,
      request.params.userId,
    );
    return reply.status(204).send();
  };

  reportTask = async (
    request: FastifyRequest<{ Params: TaskParams; Body: ReportTaskBody }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.reportTask(
        requireUser(request),
        request.params.taskId,
        request.body,
      ),
    );
  };

  listTaskReports = async (
    request: FastifyRequest<{
      Params: TaskParams;
      Querystring: PaginationQuery;
    }>,
    reply: FastifyReply,
  ) => {
    return reply.send(
      await this.service.listTaskReports(
        requireUser(request),
        request.params.taskId,
        toPage(request.query),
      ),
    );
  };
}
