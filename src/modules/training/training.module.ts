import { Type } from "@sinclair/typebox";

import { role_type } from "../../../generated/prisma/client";
import { authorize, type AppModule, type Db } from "../../shared";
import { MODULE_PREFIXES } from "../../shared/api/endpoints";
import { ERROR_RESPONSES, PaginationQuery } from "../../shared/api/schemas";
import type { IdentityApi } from "../identity";

import { CategoriesRepository } from "./categories.repository";
import { PlansRepository } from "./plans.repository";
import { TasksRepository } from "./tasks.repository";
import { TrainingController } from "./training.controller";
import {
  AssignPlanBody,
  CategoryListResponse,
  CreatePlanBody,
  CreateTaskBody,
  PlanDetailsResponse,
  PlanListResponse,
  PlanParams,
  PlanResponse,
  PlanUserParams,
  ReportListResponse,
  ReportResponse,
  ReportTaskBody,
  TaskParams,
  TaskResponse,
  UpdatePlanBody,
  UpdateTaskBody,
} from "./training.schemas";
import { TrainingService } from "./training.service";

type Deps = {
  db: Db;
  identity: IdentityApi;
};

export function createTrainingModule(deps: Deps): AppModule {
  const service = new TrainingService({
    plans: new PlansRepository(deps.db),
    tasks: new TasksRepository(deps.db),
    categories: new CategoriesRepository(deps.db),
    identity: deps.identity,
  });
  const controller = new TrainingController(service);

  return {
    name: "training",
    prefix: MODULE_PREFIXES.training,
    routes: async (fastify) => {
      const onRequest = [
        fastify.authenticate,
        authorize(role_type.ADMIN, role_type.COACH, role_type.SPORTSMAN),
      ];
      const security = [{ bearerAuth: [] }];
      const noContent = { 204: Type.Null(), ...ERROR_RESPONSES };

      fastify.get("/categories", {
        schema: {
          querystring: PaginationQuery,
          security,
          response: { 200: CategoryListResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.listCategories,
      });

      fastify.get("/plans", {
        schema: {
          querystring: PaginationQuery,
          security,
          response: { 200: PlanListResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.listPlans,
      });

      fastify.post("/plans", {
        schema: {
          body: CreatePlanBody,
          security,
          response: { 201: PlanResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.createPlan,
      });

      fastify.get("/plans/:planId", {
        schema: {
          params: PlanParams,
          security,
          response: { 200: PlanDetailsResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.getPlan,
      });

      fastify.patch("/plans/:planId", {
        schema: {
          params: PlanParams,
          body: UpdatePlanBody,
          security,
          response: { 200: PlanResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.updatePlan,
      });

      fastify.delete("/plans/:planId", {
        schema: { params: PlanParams, security, response: noContent },
        onRequest,
        handler: controller.deletePlan,
      });

      fastify.post("/plans/:planId/tasks", {
        schema: {
          params: PlanParams,
          body: CreateTaskBody,
          security,
          response: { 201: TaskResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.addTask,
      });

      fastify.patch("/tasks/:taskId", {
        schema: {
          params: TaskParams,
          body: UpdateTaskBody,
          security,
          response: { 200: TaskResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.updateTask,
      });

      fastify.delete("/tasks/:taskId", {
        schema: { params: TaskParams, security, response: noContent },
        onRequest,
        handler: controller.deleteTask,
      });

      fastify.post("/plans/:planId/users", {
        schema: {
          params: PlanParams,
          body: AssignPlanBody,
          security,
          response: noContent,
        },
        onRequest,
        handler: controller.assignPlan,
      });

      fastify.delete("/plans/:planId/users/:userId", {
        schema: { params: PlanUserParams, security, response: noContent },
        onRequest,
        handler: controller.unassignPlan,
      });

      // Звіт спортсмена по завданню: один на пару (завдання, автор).
      fastify.put("/tasks/:taskId/report", {
        schema: {
          params: TaskParams,
          body: ReportTaskBody,
          security,
          response: { 200: ReportResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.reportTask,
      });

      fastify.get("/tasks/:taskId/reports", {
        schema: {
          params: TaskParams,
          querystring: PaginationQuery,
          security,
          response: { 200: ReportListResponse, ...ERROR_RESPONSES },
        },
        onRequest,
        handler: controller.listTaskReports,
      });
    },
  };
}
