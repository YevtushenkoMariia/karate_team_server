import { Static, Type } from "@sinclair/typebox";

import {
  task_status_type,
  week_day_type,
} from "../../../generated/prisma/client";
import { UuidSchema } from "../../shared/api/schemas";

export const PlanParams = Type.Object({
  planId: UuidSchema,
});

export const TaskParams = Type.Object({
  taskId: UuidSchema,
});

export const PlanUserParams = Type.Object({
  planId: UuidSchema,
  userId: UuidSchema,
});

export const CreatePlanBody = Type.Object({
  name: Type.String({ minLength: 1, maxLength: 100 }),
  description: Type.Optional(Type.String({ maxLength: 2000 })),
});

export const UpdatePlanBody = Type.Object({
  name: Type.Optional(Type.String({ minLength: 1, maxLength: 100 })),
  description: Type.Optional(
    Type.Union([Type.String({ maxLength: 2000 }), Type.Null()]),
  ),
});

/** Обмеження повторюють колонки й CHECK-констрейнти training_tasks. */
const taskFields = {
  title: Type.String({ minLength: 1, maxLength: 100 }),
  task_order: Type.Integer({ minimum: 1 }),
  week_day: Type.Optional(Type.Enum(week_day_type)),
  description: Type.Optional(Type.String({ maxLength: 2000 })),
  duration_minutes: Type.Optional(Type.Integer({ minimum: 1, maximum: 1440 })),
  repeat_number: Type.Optional(Type.Integer({ minimum: 0, maximum: 1000 })),
  sets_number: Type.Optional(Type.Integer({ minimum: 0, maximum: 1000 })),
  video_url: Type.Optional(Type.String({ maxLength: 255 })),
  category_id: Type.Optional(UuidSchema),
};

export const CreateTaskBody = Type.Object(taskFields);

export const UpdateTaskBody = Type.Object({
  title: Type.Optional(taskFields.title),
  task_order: Type.Optional(taskFields.task_order),
  week_day: taskFields.week_day,
  description: taskFields.description,
  duration_minutes: taskFields.duration_minutes,
  repeat_number: taskFields.repeat_number,
  sets_number: taskFields.sets_number,
  video_url: taskFields.video_url,
  category_id: taskFields.category_id,
});

export const AssignPlanBody = Type.Object({
  userId: UuidSchema,
  start_date: Type.String({ format: "date" }),
  end_date: Type.String({ format: "date" }),
});

export const ReportTaskBody = Type.Object({
  status: Type.Enum(task_status_type),
  comment: Type.Optional(
    Type.Union([Type.String({ maxLength: 2000 }), Type.Null()]),
  ),
  video_url: Type.Optional(
    Type.Union([Type.String({ maxLength: 255 }), Type.Null()]),
  ),
});

export const PlanResponse = Type.Object({
  id: UuidSchema,
  name: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
  author_id: Type.Union([UuidSchema, Type.Null()]),
});

export const PlanListResponse = Type.Array(PlanResponse);

export const TaskResponse = Type.Object({
  id: UuidSchema,
  plan_id: Type.String(),
  title: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
  task_order: Type.Integer(),
  week_day: Type.Union([Type.Enum(week_day_type), Type.Null()]),
  duration_minutes: Type.Union([Type.Integer(), Type.Null()]),
  repeat_number: Type.Union([Type.Integer(), Type.Null()]),
  sets_number: Type.Union([Type.Integer(), Type.Null()]),
  video_url: Type.Union([Type.String(), Type.Null()]),
  category_id: Type.Union([UuidSchema, Type.Null()]),
});

export const PlanDetailsResponse = Type.Object({
  id: UuidSchema,
  name: Type.String(),
  description: Type.Union([Type.String(), Type.Null()]),
  author_id: Type.Union([UuidSchema, Type.Null()]),
  tasks: Type.Array(TaskResponse),
});

export const ReportResponse = Type.Object({
  id: UuidSchema,
  task_id: Type.String(),
  author_id: Type.String(),
  status: Type.Enum(task_status_type),
  comment: Type.Union([Type.String(), Type.Null()]),
  video_url: Type.Union([Type.String(), Type.Null()]),
});

export const ReportListResponse = Type.Array(ReportResponse);

export const CategoryListResponse = Type.Array(
  Type.Object({ id: UuidSchema, name: Type.String() }),
);

export type PlanParams = Static<typeof PlanParams>;
export type TaskParams = Static<typeof TaskParams>;
export type PlanUserParams = Static<typeof PlanUserParams>;
export type CreatePlanBody = Static<typeof CreatePlanBody>;
export type UpdatePlanBody = Static<typeof UpdatePlanBody>;
export type CreateTaskBody = Static<typeof CreateTaskBody>;
export type UpdateTaskBody = Static<typeof UpdateTaskBody>;
export type AssignPlanBody = Static<typeof AssignPlanBody>;
export type ReportTaskBody = Static<typeof ReportTaskBody>;
