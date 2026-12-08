import { FastifyReply, FastifyRequest } from "fastify";

import { toPage, type PaginationQuery } from "../../shared/api/schemas";

import { LocationsRepository } from "./locations.repository";

type ListRequest = FastifyRequest<{ Querystring: PaginationQuery }>;

export class LocationsController {
  constructor(private readonly repository: LocationsRepository) {}

  getCities = async (request: ListRequest, reply: FastifyReply) => {
    return reply.send(
      await this.repository.findAllCities(toPage(request.query)),
    );
  };

  getClubs = async (request: ListRequest, reply: FastifyReply) => {
    return reply.send(
      await this.repository.findAllClubs(toPage(request.query)),
    );
  };
}
