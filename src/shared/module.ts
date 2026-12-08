import type { FastifyPluginAsyncTypebox } from "@fastify/type-provider-typebox";

// What every module hands to the composition root (app.ts).
// Маршрути описуються з TypeBox-провайдером, тому типи body, params
// і відповідей виводяться зі схем, а не дублюються вручну.
export type AppModule = {
  name: string;
  prefix: string;
  routes: FastifyPluginAsyncTypebox;
};
