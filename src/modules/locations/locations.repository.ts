import type { Page } from "../../shared/api/schemas";
import { isUniqueViolation, type DbClient } from "../../shared";
import type { Place, PlaceId } from "./locations.types";

const placeSelect = { id: true, name: true } as const;

export class LocationsRepository {
  constructor(private readonly db: DbClient) {}

  // Порядок за назвою робить пагінацію стабільною.
  findAllCities(page: Page): Promise<Place[]> {
    return this.db.cities.findMany({
      select: placeSelect,
      orderBy: { name: "asc" },
      take: page.take,
      skip: page.skip,
    });
  }

  findAllClubs(page: Page): Promise<Place[]> {
    return this.db.clubs.findMany({
      select: placeSelect,
      orderBy: { name: "asc" },
      take: page.take,
      skip: page.skip,
    });
  }

  findCityById(id: string): Promise<Place | null> {
    return this.db.cities.findUnique({ where: { id }, select: placeSelect });
  }

  findClubById(id: string): Promise<Place | null> {
    return this.db.clubs.findUnique({ where: { id }, select: placeSelect });
  }

  async findOrCreateCity(cityName: string): Promise<string> {
    return this.findOrCreate(
      () => this.findCityByName(cityName),
      () =>
        this.db.cities.create({
          data: { name: cityName },
          select: { id: true },
        }),
    );
  }

  async findOrCreateClub(
    clubName: string,
    cityId: string | null,
  ): Promise<string> {
    return this.findOrCreate(
      // Клуб шукаємо в межах міста: однакові назви в різних містах —
      // це різні клуби.
      () => this.findClubByName(clubName, cityId),
      () =>
        this.db.clubs.create({
          data: { name: clubName, city_id: cityId ?? undefined },
          select: { id: true },
        }),
    );
  }

  private findCityByName(name: string): Promise<PlaceId | null> {
    return this.db.cities.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
      select: { id: true },
    });
  }

  private findClubByName(
    name: string,
    cityId: string | null,
  ): Promise<PlaceId | null> {
    return this.db.clubs.findFirst({
      where: {
        name: { equals: name, mode: "insensitive" },
        city_id: cityId,
      },
      select: { id: true },
    });
  }

  /**
   * «Знайти або створити» без гонки: якщо між пошуком і створенням
   * той самий запис устиг створити паралельний запит, ловимо P2002
   * і перечитуємо його замість того, щоб віддавати користувачу 409.
   */
  private async findOrCreate(
    find: () => Promise<PlaceId | null>,
    create: () => Promise<PlaceId>,
  ): Promise<string> {
    const existing = await find();
    if (existing) {
      return existing.id;
    }

    try {
      const created = await create();
      return created.id;
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }

      const concurrent = await find();
      if (!concurrent) {
        throw error;
      }

      return concurrent.id;
    }
  }
}
