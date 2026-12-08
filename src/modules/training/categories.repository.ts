import type { DbClient } from "../../shared";

import type { CategoryStore, Page, TaskCategoryDto } from "./training.types";

export class CategoriesRepository implements CategoryStore {
  constructor(private readonly db: DbClient) {}

  findAll(page: Page): Promise<TaskCategoryDto[]> {
    return this.db.task_categories.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: page.take,
      skip: page.skip,
    });
  }
}
