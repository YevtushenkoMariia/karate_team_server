import type { DbClient } from "../../shared";

import { LocationsRepository } from "./locations.repository";
import { PlaceCache } from "./place-cache";
import type { Place } from "./locations.types";

export type { Place } from "./locations.types";

// Public contract of the locations module. Other modules depend on this
// interface only, never on the repository or the cities/clubs tables.
export interface LocationsApi {
  withTransaction(tx: DbClient): LocationsApi;
  findCityById(id: string): Promise<Place | null>;
  findClubById(id: string): Promise<Place | null>;
  findOrCreateCity(name: string): Promise<string>;
  findOrCreateClub(name: string, cityId: string | null): Promise<string>;
}

export function createLocationsApi(
  repository: LocationsRepository,
): LocationsApi {
  return {
    withTransaction: (tx) => createLocationsApi(new LocationsRepository(tx)),
    findCityById: (id) => repository.findCityById(id),
    findClubById: (id) => repository.findClubById(id),
    findOrCreateCity: (name) => repository.findOrCreateCity(name),
    findOrCreateClub: (name, cityId) =>
      repository.findOrCreateClub(name, cityId),
  };
}

type CacheOptions = {
  ttlMs: number;
  maxSize: number;
};

/**
 * Кешує читання міст і клубів за id. Довідники змінюються рідко, а
 * профіль читає їх щоразу.
 *
 * `withTransaction` віддає некешовану версію: усередині транзакції
 * читання має бачити те, що та сама транзакція щойно записала.
 */
/** Читання через кеш: промах → запит у базу й запис результату. */
async function readCached(
  cache: PlaceCache<Place | null>,
  id: string,
  load: (id: string) => Promise<Place | null>,
): Promise<Place | null> {
  const cached = cache.get(id);

  if (cached !== undefined) {
    return cached;
  }

  const value = await load(id);
  cache.set(id, value);

  return value;
}

export function withPlaceCache(
  api: LocationsApi,
  { ttlMs, maxSize }: CacheOptions,
): LocationsApi {
  const cities = new PlaceCache<Place | null>(ttlMs, maxSize);
  const clubs = new PlaceCache<Place | null>(ttlMs, maxSize);

  return {
    withTransaction: (tx) => api.withTransaction(tx),
    findCityById: (id) => readCached(cities, id, api.findCityById),
    findClubById: (id) => readCached(clubs, id, api.findClubById),

    async findOrCreateCity(name) {
      const id = await api.findOrCreateCity(name);
      // Запис могли щойно створити — попередній «немає такого» в кеші
      // більше не правда.
      cities.delete(id);

      return id;
    },

    async findOrCreateClub(name, cityId) {
      const id = await api.findOrCreateClub(name, cityId);
      clubs.delete(id);

      return id;
    },
  };
}
