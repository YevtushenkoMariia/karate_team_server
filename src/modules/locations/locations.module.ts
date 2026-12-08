import type { AppModule, Db } from "../../shared";
import { LocationsRepository } from "./locations.repository";
import { LocationsController } from "./locations.controller";
import {
  createLocationsApi,
  withPlaceCache,
  LocationsApi,
} from "./locations.api";
import { MODULE_PREFIXES } from "../../shared/api/endpoints";
import { ERROR_RESPONSES, PaginationQuery } from "../../shared/api/schemas";
import { PlacesResponse } from "./locations.schemas";

type Deps = {
  db: Db;
};

/** Довідники читаються часто й майже не змінюються. */
const PLACE_CACHE = { ttlMs: 5 * 60_000, maxSize: 500 };

export function createLocationsModule({
  db,
}: Deps): AppModule & { api: LocationsApi } {
  const repository = new LocationsRepository(db);
  const controller = new LocationsController(repository);

  return {
    name: "locations",
    prefix: MODULE_PREFIXES.locations,
    api: withPlaceCache(createLocationsApi(repository), PLACE_CACHE),
    routes: async (fastify) => {
      const schema = {
        querystring: PaginationQuery,
        response: { 200: PlacesResponse, ...ERROR_RESPONSES },
      };

      fastify.get("/cities", { schema, handler: controller.getCities });
      fastify.get("/clubs", { schema, handler: controller.getClubs });
    },
  };
}
