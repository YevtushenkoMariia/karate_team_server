import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createLocationsApi,
  withPlaceCache,
} from "../src/modules/locations/locations.api";
import { PlaceCache } from "../src/modules/locations/place-cache";
import type { LocationsApi, Place } from "../src/modules/locations";
import type { DbClient } from "../src/shared";

afterEach(() => {
  vi.useRealTimers();
});

describe("PlaceCache", () => {
  it("віддає збережене значення", () => {
    const cache = new PlaceCache<string>(1000, 10);
    cache.set("a", "Львів");

    expect(cache.get("a")).toBe("Львів");
  });

  it("забуває значення після терміну життя", () => {
    vi.useFakeTimers();
    const cache = new PlaceCache<string>(1000, 10);
    cache.set("a", "Львів");

    vi.advanceTimersByTime(1001);

    expect(cache.get("a")).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it("не росте безмежно: виселяє найстаріший ключ", () => {
    const cache = new PlaceCache<number>(1000, 2);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);

    expect(cache.size).toBe(2);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("c")).toBe(3);
  });

  it("розрізняє збережений null і відсутність ключа", () => {
    const cache = new PlaceCache<string | null>(1000, 10);
    cache.set("a", null);

    expect(cache.get("a")).toBeNull();
    expect(cache.get("b")).toBeUndefined();
  });
});

const CITY: Place = { id: "city-1", name: "Львів" };

function fakeApi() {
  const findCityById = vi.fn(async (id: string) =>
    id === CITY.id ? CITY : null,
  );
  const findOrCreateCity = vi.fn(async () => CITY.id);
  const withTransaction = vi.fn((): LocationsApi => uncached);

  const uncached: LocationsApi = {
    withTransaction,
    findCityById,
    findClubById: vi.fn(async () => null),
    findOrCreateCity,
    findOrCreateClub: vi.fn(async () => "club-1"),
  };

  return { uncached, findCityById, findOrCreateCity, withTransaction };
}

describe("withPlaceCache", () => {
  it("ходить у базу один раз на id", async () => {
    const { uncached, findCityById } = fakeApi();
    const api = withPlaceCache(uncached, { ttlMs: 1000, maxSize: 10 });

    await api.findCityById(CITY.id);
    await api.findCityById(CITY.id);

    expect(findCityById).toHaveBeenCalledTimes(1);
  });

  it("кешує і відсутність міста, не питаючи базу повторно", async () => {
    const { uncached, findCityById } = fakeApi();
    const api = withPlaceCache(uncached, { ttlMs: 1000, maxSize: 10 });

    await expect(api.findCityById("missing")).resolves.toBeNull();
    await expect(api.findCityById("missing")).resolves.toBeNull();

    expect(findCityById).toHaveBeenCalledTimes(1);
  });

  it("скидає запис після створення міста", async () => {
    const { uncached, findCityById } = fakeApi();
    const api = withPlaceCache(uncached, { ttlMs: 1000, maxSize: 10 });

    await api.findCityById(CITY.id);
    await api.findOrCreateCity("Львів");
    await api.findCityById(CITY.id);

    expect(findCityById).toHaveBeenCalledTimes(2);
  });

  it("у транзакції віддає некешований api", () => {
    const { uncached, withTransaction } = fakeApi();
    const api = withPlaceCache(uncached, { ttlMs: 1000, maxSize: 10 });

    const inTransaction = api.withTransaction({} as DbClient);

    expect(withTransaction).toHaveBeenCalledOnce();
    expect(inTransaction).toBe(uncached);
  });

  it("не ламає звичайний api поверх репозиторію", () => {
    // Перевіряємо лише форму: кеш не має з'їдати методи.
    const api = withPlaceCache(createLocationsApi({} as never), {
      ttlMs: 1,
      maxSize: 1,
    });

    expect(typeof api.findCityById).toBe("function");
    expect(typeof api.findOrCreateClub).toBe("function");
  });
});
