import type { DbClient } from "../../shared";

import type {
  CreatePlanData,
  Page,
  PlanStore,
  TrainingPlanDto,
  UpdatePlanData,
} from "./training.types";

const planSelect = {
  id: true,
  name: true,
  description: true,
  author_id: true,
} as const;

export class PlansRepository implements PlanStore {
  constructor(private readonly db: DbClient) {}

  create(data: CreatePlanData): Promise<TrainingPlanDto> {
    return this.db.training_plans.create({
      data: {
        name: data.name,
        description: data.description,
        author_id: data.authorId,
      },
      select: planSelect,
    });
  }

  findById(planId: string): Promise<TrainingPlanDto | null> {
    return this.db.training_plans.findUnique({
      where: { id: planId },
      select: planSelect,
    });
  }

  findByAuthor(authorId: string, page: Page): Promise<TrainingPlanDto[]> {
    return this.db.training_plans.findMany({
      where: { author_id: authorId },
      select: planSelect,
      orderBy: [{ created_at: "desc" }, { id: "asc" }],
      take: page.take,
      skip: page.skip,
    });
  }

  findAssignedTo(userId: string, page: Page): Promise<TrainingPlanDto[]> {
    return this.db.training_plans.findMany({
      where: { training_plan_users: { some: { user_id: userId } } },
      select: planSelect,
      orderBy: [{ created_at: "desc" }, { id: "asc" }],
      take: page.take,
      skip: page.skip,
    });
  }

  update(planId: string, data: UpdatePlanData): Promise<TrainingPlanDto> {
    return this.db.training_plans.update({
      where: { id: planId },
      data,
      select: planSelect,
    });
  }

  async delete(planId: string): Promise<void> {
    await this.db.training_plans.delete({ where: { id: planId } });
  }

  async assignUser(
    planId: string,
    userId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<void> {
    await this.db.training_plan_users.upsert({
      where: { plan_id_user_id: { plan_id: planId, user_id: userId } },
      update: { start_date: startDate, end_date: endDate },
      create: {
        plan_id: planId,
        user_id: userId,
        start_date: startDate,
        end_date: endDate,
      },
    });
  }

  async unassignUser(planId: string, userId: string): Promise<void> {
    await this.db.training_plan_users.deleteMany({
      where: { plan_id: planId, user_id: userId },
    });
  }

  async isAssignedTo(planId: string, userId: string): Promise<boolean> {
    const assignment = await this.db.training_plan_users.findUnique({
      where: { plan_id_user_id: { plan_id: planId, user_id: userId } },
      select: { plan_id: true },
    });

    return assignment !== null;
  }
}
