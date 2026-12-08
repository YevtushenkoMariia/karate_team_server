import type { DbClient } from "../../shared";
import type { Place, PlaceId } from "./locations.types";

const placeSelect = { id: true, name: true } as const;

export class LocationsRepository {
  constructor(private readonly db: DbClient) {}

  findAllCities(): Promise<Place[]> {
    return this.db.cities.findMany({ select: placeSelect });
  }

  findAllClubs(): Promise<Place[]> {
    return this.db.clubs.findMany({ select: placeSelect });
  }

  findCityById(id: string): Promise<Place | null> {
    return this.db.cities.findUnique({ where: { id }, select: placeSelect });
  }

  findClubById(id: string): Promise<Place | null> {
    return this.db.clubs.findUnique({ where: { id }, select: placeSelect });
  }

  async findOrCreateCity(cityName: string): Promise<string> {
    const existingCity: PlaceId | null = await this.db.cities.findFirst({
      where: { name: { equals: cityName, mode: "insensitive" } },
      select: { id: true },
    });

    if (existingCity) {
      return existingCity.id;
    }

    const createdCity: PlaceId = await this.db.cities.create({
      data: { name: cityName },
      select: { id: true },
    });

    return createdCity.id;
  }

  async findOrCreateClub(
    clubName: string,
    cityId: string | null,
  ): Promise<string> {
    // Клуб шукаємо в межах міста: однакові назви в різних містах —
    // це різні клуби.
    const existingClub: PlaceId | null = await this.db.clubs.findFirst({
      where: {
        name: { equals: clubName, mode: "insensitive" },
        city_id: cityId,
      },
      select: { id: true },
    });

    if (existingClub) {
      return existingClub.id;
    }

    const createdClub: PlaceId = await this.db.clubs.create({
      data: {
        name: clubName,
        city_id: cityId ?? undefined,
      },
      select: { id: true },
    });

    return createdClub.id;
  }
}
