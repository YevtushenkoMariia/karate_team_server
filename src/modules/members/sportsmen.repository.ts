import type { DbClient } from "../../shared";
import type { SportsmanData, SportsmanProfileRecord } from "./members.types";

export class SportsmenRepository {
  constructor(private readonly db: DbClient) {}

  async ensureExists(userId: string): Promise<void> {
    await this.db.sportsmen.upsert({
      where: { user_id: userId },
      update: {},
      create: { user_id: userId },
    });
  }

  async upsert(userId: string, data: SportsmanData): Promise<void> {
    await this.db.sportsmen.upsert({
      where: { user_id: userId },
      update: data,
      create: { user_id: userId, ...data },
    });
  }

  /** Ідемпотентне призначення: повторний запит нічого не змінює. */
  async assignCoach(sportsmanId: string, coachId: string): Promise<void> {
    await this.db.coach_sportsman.upsert({
      where: {
        coach_id_sportsman_id: {
          coach_id: coachId,
          sportsman_id: sportsmanId,
        },
      },
      update: {},
      create: { coach_id: coachId, sportsman_id: sportsmanId },
    });
  }

  async unassignCoach(sportsmanId: string, coachId: string): Promise<void> {
    await this.db.coach_sportsman.deleteMany({
      where: { coach_id: coachId, sportsman_id: sportsmanId },
    });
  }

  async isCoachOfSportsman(
    coachId: string,
    sportsmanId: string,
  ): Promise<boolean> {
    const assignment = await this.db.coach_sportsman.findFirst({
      where: { coach_id: coachId, sportsman_id: sportsmanId },
      select: { coach_id: true },
    });

    return assignment !== null;
  }

  findByUserId(userId: string): Promise<SportsmanProfileRecord | null> {
    return this.db.sportsmen.findUnique({
      where: { user_id: userId },
      select: {
        karate_level: true,
        status: true,
        city_id: true,
        club_id: true,
        // Усі тренери спортсмена, а не лише перший.
        coach_sportsman: {
          select: { coach_id: true },
        },
      },
    });
  }
}
