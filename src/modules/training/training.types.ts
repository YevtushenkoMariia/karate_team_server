import type {
  task_status_type,
  week_day_type,
} from "../../../generated/prisma/client";

export type TrainingPlanDto = {
  id: string;
  name: string;
  description: string | null;
  author_id: string | null;
};

export type TrainingTaskDto = {
  id: string;
  plan_id: string;
  title: string;
  description: string | null;
  task_order: number;
  week_day: week_day_type | null;
  duration_minutes: number | null;
  repeat_number: number | null;
  sets_number: number | null;
  video_url: string | null;
  category_id: string | null;
};

export type TrainingPlanDetailsDto = TrainingPlanDto & {
  tasks: TrainingTaskDto[];
};

export type TaskReportDto = {
  id: string;
  task_id: string;
  author_id: string;
  status: task_status_type;
  comment: string | null;
  video_url: string | null;
};

export type TaskCategoryDto = {
  id: string;
  name: string;
};

export type PlanAssignmentDto = {
  plan_id: string;
  user_id: string;
  start_date: Date;
  end_date: Date;
};

export type CreatePlanData = {
  name: string;
  description?: string;
  authorId: string;
};

export type UpdatePlanData = {
  name?: string;
  description?: string | null;
};

export type CreateTaskData = {
  planId: string;
  title: string;
  task_order: number;
  week_day?: week_day_type;
  description?: string;
  duration_minutes?: number;
  repeat_number?: number;
  sets_number?: number;
  video_url?: string;
  category_id?: string;
};

export type UpdateTaskData = Omit<Partial<CreateTaskData>, "planId">;

export type UpsertReportData = {
  status: task_status_type;
  comment?: string | null;
  video_url?: string | null;
};

/** Сховище планів і їх призначень спортсменам. */
export type PlanStore = {
  create(data: CreatePlanData): Promise<TrainingPlanDto>;
  findById(planId: string): Promise<TrainingPlanDto | null>;
  findByAuthor(authorId: string, page: Page): Promise<TrainingPlanDto[]>;
  findAssignedTo(userId: string, page: Page): Promise<TrainingPlanDto[]>;
  update(planId: string, data: UpdatePlanData): Promise<TrainingPlanDto>;
  delete(planId: string): Promise<void>;
  assignUser(
    planId: string,
    userId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<void>;
  unassignUser(planId: string, userId: string): Promise<void>;
  isAssignedTo(planId: string, userId: string): Promise<boolean>;
};

/** Сховище завдань плану та звітів по них. */
export type TaskStore = {
  create(data: CreateTaskData): Promise<TrainingTaskDto>;
  findById(taskId: string): Promise<TrainingTaskDto | null>;
  findByPlan(planId: string): Promise<TrainingTaskDto[]>;
  update(taskId: string, data: UpdateTaskData): Promise<TrainingTaskDto>;
  delete(taskId: string): Promise<void>;
  upsertReport(
    taskId: string,
    authorId: string,
    data: UpsertReportData,
  ): Promise<TaskReportDto>;
  findReports(taskId: string, page: Page): Promise<TaskReportDto[]>;
};

export type CategoryStore = {
  findAll(page: Page): Promise<TaskCategoryDto[]>;
};

export type Page = {
  take: number;
  skip: number;
};
