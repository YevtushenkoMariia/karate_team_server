import { role_type, task_status_type } from "../../../generated/prisma/client";
import {
  BadRequestError,
  ForbiddenError,
  JwtUser,
  NotFoundError,
} from "../../shared";
import type { IdentityApi } from "../identity";

import type {
  CategoryStore,
  CreateTaskData,
  Page,
  PlanStore,
  TaskCategoryDto,
  TaskReportDto,
  TaskStore,
  TrainingPlanDetailsDto,
  TrainingPlanDto,
  TrainingTaskDto,
  UpdatePlanData,
  UpdateTaskData,
  UpsertReportData,
} from "./training.types";

type Deps = {
  plans: PlanStore;
  tasks: TaskStore;
  categories: CategoryStore;
  identity: IdentityApi;
};

/**
 * Тренувальні плани: створює й редагує їх тренер (або адмін),
 * спортсмен бачить лише призначені йому плани й звітує по завданнях.
 */
export class TrainingService {
  constructor(private readonly deps: Deps) {}

  async listCategories(page: Page): Promise<TaskCategoryDto[]> {
    return this.deps.categories.findAll(page);
  }

  /**
   * Тренер і адмін бачать свої плани, спортсмен — призначені йому.
   * Так одна ручка працює для всіх ролей і не віддає чужого.
   */
  async listPlans(authUser: JwtUser, page: Page): Promise<TrainingPlanDto[]> {
    const user = await this.requireUser(authUser.id);

    if (user.role === role_type.SPORTSMAN) {
      return this.deps.plans.findAssignedTo(user.id, page);
    }

    return this.deps.plans.findByAuthor(user.id, page);
  }

  async createPlan(
    authUser: JwtUser,
    data: { name: string; description?: string },
  ): Promise<TrainingPlanDto> {
    const author = await this.requirePlanManager(authUser.id);

    return this.deps.plans.create({ ...data, authorId: author.id });
  }

  async getPlan(
    authUser: JwtUser,
    planId: string,
  ): Promise<TrainingPlanDetailsDto> {
    const plan = await this.requireVisiblePlan(authUser, planId);
    const tasks = await this.deps.tasks.findByPlan(plan.id);

    return { ...plan, tasks };
  }

  async updatePlan(
    authUser: JwtUser,
    planId: string,
    data: UpdatePlanData,
  ): Promise<TrainingPlanDto> {
    if (data.name === undefined && data.description === undefined) {
      throw new BadRequestError("At least one plan field must be provided");
    }

    await this.requireOwnedPlan(authUser, planId);

    return this.deps.plans.update(planId, data);
  }

  async deletePlan(authUser: JwtUser, planId: string): Promise<void> {
    await this.requireOwnedPlan(authUser, planId);
    await this.deps.plans.delete(planId);
  }

  async addTask(
    authUser: JwtUser,
    planId: string,
    data: Omit<CreateTaskData, "planId">,
  ): Promise<TrainingTaskDto> {
    await this.requireOwnedPlan(authUser, planId);

    return this.deps.tasks.create({ ...data, planId });
  }

  async updateTask(
    authUser: JwtUser,
    taskId: string,
    data: UpdateTaskData,
  ): Promise<TrainingTaskDto> {
    if (Object.keys(data).length === 0) {
      throw new BadRequestError("At least one task field must be provided");
    }

    const task = await this.requireTask(taskId);
    await this.requireOwnedPlan(authUser, task.plan_id);

    return this.deps.tasks.update(taskId, data);
  }

  async deleteTask(authUser: JwtUser, taskId: string): Promise<void> {
    const task = await this.requireTask(taskId);
    await this.requireOwnedPlan(authUser, task.plan_id);
    await this.deps.tasks.delete(taskId);
  }

  async assignPlan(
    authUser: JwtUser,
    planId: string,
    data: { userId: string; startDate: string; endDate: string },
  ): Promise<void> {
    await this.requireOwnedPlan(authUser, planId);

    const sportsman = await this.deps.identity.findUserById(data.userId);
    if (!sportsman) {
      throw new NotFoundError("User not found");
    }

    if (sportsman.role !== role_type.SPORTSMAN) {
      throw new BadRequestError("A plan can be assigned to a sportsman only");
    }

    const startDate = new Date(data.startDate);
    const endDate = new Date(data.endDate);

    if (endDate < startDate) {
      throw new BadRequestError("end_date must not be before start_date");
    }

    await this.deps.plans.assignUser(planId, sportsman.id, startDate, endDate);
  }

  async unassignPlan(
    authUser: JwtUser,
    planId: string,
    userId: string,
  ): Promise<void> {
    await this.requireOwnedPlan(authUser, planId);
    await this.deps.plans.unassignUser(planId, userId);
  }

  /** Звіт пише спортсмен, якому призначений план із цим завданням. */
  async reportTask(
    authUser: JwtUser,
    taskId: string,
    data: UpsertReportData,
  ): Promise<TaskReportDto> {
    const user = await this.requireUser(authUser.id);
    const task = await this.requireTask(taskId);

    if (user.role !== role_type.SPORTSMAN) {
      throw new ForbiddenError("Only a sportsman reports on tasks");
    }

    if (!(await this.deps.plans.isAssignedTo(task.plan_id, user.id))) {
      throw new ForbiddenError("This plan is not assigned to you");
    }

    return this.deps.tasks.upsertReport(taskId, user.id, {
      status: data.status ?? task_status_type.TODO,
      comment: data.comment,
      video_url: data.video_url,
    });
  }

  /** Звіти по завданню бачить автор плану або адмін. */
  async listTaskReports(
    authUser: JwtUser,
    taskId: string,
    page: Page,
  ): Promise<TaskReportDto[]> {
    const task = await this.requireTask(taskId);
    await this.requireOwnedPlan(authUser, task.plan_id);

    return this.deps.tasks.findReports(taskId, page);
  }

  private async requireUser(userId: string) {
    const user = await this.deps.identity.findUserById(userId);
    if (!user) {
      throw new NotFoundError("User not found");
    }

    return user;
  }

  private async requirePlanManager(userId: string) {
    const user = await this.requireUser(userId);

    if (user.role !== role_type.ADMIN && user.role !== role_type.COACH) {
      throw new ForbiddenError("Only coaches and admins manage training plans");
    }

    return user;
  }

  private async requireTask(taskId: string): Promise<TrainingTaskDto> {
    const task = await this.deps.tasks.findById(taskId);
    if (!task) {
      throw new NotFoundError("Training task not found");
    }

    return task;
  }

  private async requirePlan(planId: string): Promise<TrainingPlanDto> {
    const plan = await this.deps.plans.findById(planId);
    if (!plan) {
      throw new NotFoundError("Training plan not found");
    }

    return plan;
  }

  /** Змінювати план може його автор або адмін. */
  private async requireOwnedPlan(
    authUser: JwtUser,
    planId: string,
  ): Promise<TrainingPlanDto> {
    const user = await this.requirePlanManager(authUser.id);
    const plan = await this.requirePlan(planId);

    if (user.role !== role_type.ADMIN && plan.author_id !== user.id) {
      throw new ForbiddenError("Only the plan author can manage this plan");
    }

    return plan;
  }

  /** Бачити план може автор, адмін або спортсмен, якому його призначили. */
  private async requireVisiblePlan(
    authUser: JwtUser,
    planId: string,
  ): Promise<TrainingPlanDto> {
    const user = await this.requireUser(authUser.id);
    const plan = await this.requirePlan(planId);

    if (user.role === role_type.ADMIN || plan.author_id === user.id) {
      return plan;
    }

    if (await this.deps.plans.isAssignedTo(planId, user.id)) {
      return plan;
    }

    throw new ForbiddenError("You cannot view this training plan");
  }
}
