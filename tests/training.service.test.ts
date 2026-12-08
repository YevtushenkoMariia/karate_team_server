import { beforeEach, describe, expect, it } from "vitest";

import { role_type, task_status_type } from "../src/generated/prisma/client";
import type { IdentityApi, UserSummary } from "../src/modules/identity";
import { TrainingService } from "../src/modules/training/training.service";
import type {
  CategoryStore,
  PlanStore,
  TaskReportDto,
  TaskStore,
  TrainingPlanDto,
  TrainingTaskDto,
} from "../src/modules/training/training.types";
import {
  BadRequestError,
  ForbiddenError,
  type JwtUser,
  NotFoundError,
} from "../src/shared";

const PAGE = { take: 20, skip: 0 };

function makeUser(id: string, role: role_type): UserSummary {
  return {
    id,
    name: "Name",
    surname: "Surname",
    email: `${id}@example.com`,
    role,
    gender: null,
    phone_number: null,
    birth_date: null,
  };
}

const coach = makeUser("coach-1", role_type.COACH);
const otherCoach = makeUser("coach-2", role_type.COACH);
const admin = makeUser("admin-1", role_type.ADMIN);
const sportsman = makeUser("sportsman-1", role_type.SPORTSMAN);

function authOf(user: UserSummary): JwtUser {
  return { id: user.id, email: user.email, role: user.role };
}

const plan: TrainingPlanDto = {
  id: "plan-1",
  name: "Kihon",
  description: null,
  author_id: coach.id,
};

const task: TrainingTaskDto = {
  id: "task-1",
  plan_id: plan.id,
  title: "Seiken tsuki",
  description: null,
  task_order: 1,
  week_day: null,
  duration_minutes: null,
  repeat_number: null,
  sets_number: null,
  video_url: null,
  category_id: null,
};

type Harness = {
  service: TrainingService;
  assigned: Set<string>;
  calls: string[];
};

function buildService(): Harness {
  const calls: string[] = [];
  const assigned = new Set<string>();

  const users = new Map(
    [coach, otherCoach, admin, sportsman].map((user) => [user.id, user]),
  );

  const identity = {
    findUserById: async (id: string) => users.get(id) ?? null,
  } as unknown as IdentityApi;

  const plans: PlanStore = {
    create: async (data) => {
      calls.push("plans.create");
      return {
        id: "plan-new",
        name: data.name,
        description: null,
        author_id: data.authorId,
      };
    },
    findById: async (planId) => (planId === plan.id ? plan : null),
    findByAuthor: async (authorId) => {
      calls.push(`plans.findByAuthor:${authorId}`);
      return [plan];
    },
    findAssignedTo: async (userId) => {
      calls.push(`plans.findAssignedTo:${userId}`);
      return [plan];
    },
    update: async (planId, data) => {
      calls.push("plans.update");
      return { ...plan, id: planId, name: data.name ?? plan.name };
    },
    delete: async () => {
      calls.push("plans.delete");
    },
    assignUser: async (planId, userId) => {
      calls.push("plans.assignUser");
      assigned.add(`${planId}:${userId}`);
    },
    unassignUser: async (planId, userId) => {
      calls.push("plans.unassignUser");
      assigned.delete(`${planId}:${userId}`);
    },
    isAssignedTo: async (planId, userId) => assigned.has(`${planId}:${userId}`),
  };

  const tasks: TaskStore = {
    create: async (data) => {
      calls.push("tasks.create");
      return {
        ...task,
        id: "task-new",
        plan_id: data.planId,
        title: data.title,
      };
    },
    findById: async (taskId) => (taskId === task.id ? task : null),
    findByPlan: async () => [task],
    update: async (taskId, data) => {
      calls.push("tasks.update");
      return { ...task, id: taskId, title: data.title ?? task.title };
    },
    delete: async () => {
      calls.push("tasks.delete");
    },
    upsertReport: async (taskId, authorId, data): Promise<TaskReportDto> => {
      calls.push("tasks.upsertReport");
      return {
        id: "report-1",
        task_id: taskId,
        author_id: authorId,
        status: data.status,
        comment: data.comment ?? null,
        video_url: data.video_url ?? null,
      };
    },
    findReports: async () => [],
  };

  const categories: CategoryStore = {
    findAll: async () => [{ id: "cat-1", name: "Kihon" }],
  };

  return {
    service: new TrainingService({ plans, tasks, categories, identity }),
    assigned,
    calls,
  };
}

describe("TrainingService", () => {
  let harness: Harness;

  beforeEach(() => {
    harness = buildService();
  });

  describe("listPlans", () => {
    it("returns plans authored by a coach", async () => {
      await harness.service.listPlans(authOf(coach), PAGE);

      expect(harness.calls).toContain(`plans.findByAuthor:${coach.id}`);
    });

    it("returns only assigned plans for a sportsman", async () => {
      await harness.service.listPlans(authOf(sportsman), PAGE);

      expect(harness.calls).toContain(`plans.findAssignedTo:${sportsman.id}`);
    });
  });

  describe("createPlan", () => {
    it("rejects a sportsman", async () => {
      await expect(
        harness.service.createPlan(authOf(sportsman), { name: "Mine" }),
      ).rejects.toThrow(ForbiddenError);
      expect(harness.calls).not.toContain("plans.create");
    });

    it("stores the coach as the author", async () => {
      const created = await harness.service.createPlan(authOf(coach), {
        name: "Kata",
      });

      expect(created.author_id).toBe(coach.id);
    });
  });

  describe("getPlan", () => {
    it("returns the plan with its tasks to the author", async () => {
      const details = await harness.service.getPlan(authOf(coach), plan.id);

      expect(details.tasks).toHaveLength(1);
    });

    it("hides a plan from a sportsman it is not assigned to", async () => {
      await expect(
        harness.service.getPlan(authOf(sportsman), plan.id),
      ).rejects.toThrow(ForbiddenError);
    });

    it("shows the plan to the sportsman once it is assigned", async () => {
      harness.assigned.add(`${plan.id}:${sportsman.id}`);

      const details = await harness.service.getPlan(authOf(sportsman), plan.id);

      expect(details.id).toBe(plan.id);
    });

    it("404s for an unknown plan", async () => {
      await expect(
        harness.service.getPlan(authOf(admin), "missing"),
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe("plan ownership", () => {
    it("forbids another coach from editing the plan", async () => {
      await expect(
        harness.service.updatePlan(authOf(otherCoach), plan.id, {
          name: "Hijack",
        }),
      ).rejects.toThrow(ForbiddenError);
      expect(harness.calls).not.toContain("plans.update");
    });

    it("lets an admin edit any plan", async () => {
      await harness.service.updatePlan(authOf(admin), plan.id, {
        name: "Fixed",
      });

      expect(harness.calls).toContain("plans.update");
    });

    it("rejects an empty update", async () => {
      await expect(
        harness.service.updatePlan(authOf(coach), plan.id, {}),
      ).rejects.toThrow(BadRequestError);
    });

    it("forbids another coach from deleting a task of the plan", async () => {
      await expect(
        harness.service.deleteTask(authOf(otherCoach), task.id),
      ).rejects.toThrow(ForbiddenError);
      expect(harness.calls).not.toContain("tasks.delete");
    });

    it("lets the author add a task", async () => {
      const created = await harness.service.addTask(authOf(coach), plan.id, {
        title: "Mawashi geri",
        task_order: 2,
      });

      expect(created.plan_id).toBe(plan.id);
    });
  });

  describe("assignPlan", () => {
    it("refuses to assign a plan to a coach", async () => {
      await expect(
        harness.service.assignPlan(authOf(coach), plan.id, {
          userId: otherCoach.id,
          startDate: "2026-01-01",
          endDate: "2026-02-01",
        }),
      ).rejects.toThrow(BadRequestError);
    });

    it("refuses an end date before the start date", async () => {
      await expect(
        harness.service.assignPlan(authOf(coach), plan.id, {
          userId: sportsman.id,
          startDate: "2026-02-01",
          endDate: "2026-01-01",
        }),
      ).rejects.toThrow(BadRequestError);
    });

    it("assigns the plan to a sportsman", async () => {
      await harness.service.assignPlan(authOf(coach), plan.id, {
        userId: sportsman.id,
        startDate: "2026-01-01",
        endDate: "2026-02-01",
      });

      expect(harness.assigned.has(`${plan.id}:${sportsman.id}`)).toBe(true);
    });
  });

  describe("reportTask", () => {
    it("forbids a coach from reporting", async () => {
      await expect(
        harness.service.reportTask(authOf(coach), task.id, {
          status: task_status_type.DONE,
        }),
      ).rejects.toThrow(ForbiddenError);
    });

    it("forbids a sportsman without an assignment", async () => {
      await expect(
        harness.service.reportTask(authOf(sportsman), task.id, {
          status: task_status_type.DONE,
        }),
      ).rejects.toThrow(ForbiddenError);
    });

    it("saves the report of an assigned sportsman", async () => {
      harness.assigned.add(`${plan.id}:${sportsman.id}`);

      const report = await harness.service.reportTask(
        authOf(sportsman),
        task.id,
        {
          status: task_status_type.DONE,
          comment: "Done",
        },
      );

      expect(report.author_id).toBe(sportsman.id);
      expect(report.status).toBe(task_status_type.DONE);
    });
  });

  describe("listTaskReports", () => {
    it("is closed to a sportsman", async () => {
      await expect(
        harness.service.listTaskReports(authOf(sportsman), task.id, PAGE),
      ).rejects.toThrow(ForbiddenError);
    });

    it("is open to the plan author", async () => {
      await expect(
        harness.service.listTaskReports(authOf(coach), task.id, PAGE),
      ).resolves.toEqual([]);
    });
  });
});
