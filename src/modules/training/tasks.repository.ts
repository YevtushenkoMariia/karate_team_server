import { task_status_type } from "../../../generated/prisma/client";
import type { DbClient } from "../../shared";

import type {
  CreateTaskData,
  Page,
  TaskReportDto,
  TaskStore,
  TrainingTaskDto,
  UpdateTaskData,
  UpsertReportData,
} from "./training.types";

const taskSelect = {
  id: true,
  plan_id: true,
  title: true,
  description: true,
  task_order: true,
  week_day: true,
  duration_minutes: true,
  repeat_number: true,
  sets_number: true,
  video_url: true,
  category_id: true,
} as const;

const reportSelect = {
  id: true,
  task_id: true,
  author_id: true,
  status: true,
  comment: true,
  video_url: true,
} as const;

/** plan_id і task_id у схемі nullable, але модуль завжди їх заповнює. */
function toTask(task: {
  id: string;
  plan_id: string | null;
  title: string;
  description: string | null;
  task_order: number;
  week_day: TrainingTaskDto["week_day"];
  duration_minutes: number | null;
  repeat_number: number | null;
  sets_number: number | null;
  video_url: string | null;
  category_id: string | null;
}): TrainingTaskDto {
  return { ...task, plan_id: task.plan_id ?? "" };
}

function toReport(report: {
  id: string;
  task_id: string | null;
  author_id: string | null;
  status: task_status_type | null;
  comment: string | null;
  video_url: string | null;
}): TaskReportDto {
  return {
    id: report.id,
    task_id: report.task_id ?? "",
    author_id: report.author_id ?? "",
    status: report.status ?? task_status_type.TODO,
    comment: report.comment,
    video_url: report.video_url,
  };
}

export class TasksRepository implements TaskStore {
  constructor(private readonly db: DbClient) {}

  async create(data: CreateTaskData): Promise<TrainingTaskDto> {
    const task = await this.db.training_tasks.create({
      data: {
        plan_id: data.planId,
        title: data.title,
        task_order: data.task_order,
        week_day: data.week_day,
        description: data.description,
        duration_minutes: data.duration_minutes,
        repeat_number: data.repeat_number,
        sets_number: data.sets_number,
        video_url: data.video_url,
        category_id: data.category_id,
      },
      select: taskSelect,
    });

    return toTask(task);
  }

  async findById(taskId: string): Promise<TrainingTaskDto | null> {
    const task = await this.db.training_tasks.findUnique({
      where: { id: taskId },
      select: taskSelect,
    });

    return task ? toTask(task) : null;
  }

  async findByPlan(planId: string): Promise<TrainingTaskDto[]> {
    const tasks = await this.db.training_tasks.findMany({
      where: { plan_id: planId },
      select: taskSelect,
      orderBy: [{ task_order: "asc" }, { id: "asc" }],
    });

    return tasks.map(toTask);
  }

  async update(taskId: string, data: UpdateTaskData): Promise<TrainingTaskDto> {
    const task = await this.db.training_tasks.update({
      where: { id: taskId },
      data,
      select: taskSelect,
    });

    return toTask(task);
  }

  async delete(taskId: string): Promise<void> {
    await this.db.training_tasks.delete({ where: { id: taskId } });
  }

  async upsertReport(
    taskId: string,
    authorId: string,
    data: UpsertReportData,
  ): Promise<TaskReportDto> {
    // Один звіт на пару (завдання, автор) — гарантує unique-індекс.
    const report = await this.db.training_task_reports.upsert({
      where: {
        task_id_author_id: { task_id: taskId, author_id: authorId },
      },
      update: data,
      create: { task_id: taskId, author_id: authorId, ...data },
      select: reportSelect,
    });

    return toReport(report);
  }

  async findReports(taskId: string, page: Page): Promise<TaskReportDto[]> {
    const reports = await this.db.training_task_reports.findMany({
      where: { task_id: taskId },
      select: reportSelect,
      orderBy: [{ updated_at: "desc" }, { id: "asc" }],
      take: page.take,
      skip: page.skip,
    });

    return reports.map(toReport);
  }
}
