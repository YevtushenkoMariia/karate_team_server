// Public API of the training module. Other modules may import ONLY from here.
export { createTrainingModule } from "./training.module";
export type {
  PlanAssignmentDto,
  TaskCategoryDto,
  TaskReportDto,
  TrainingPlanDetailsDto,
  TrainingPlanDto,
  TrainingTaskDto,
} from "./training.types";
