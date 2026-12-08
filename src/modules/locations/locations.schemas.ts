import { Static, Type } from "@sinclair/typebox";
import { PlaceSchema } from "../../shared/api/schemas";

/** Довідник міст або клубів. */
export const PlacesResponse = Type.Array(PlaceSchema);

export type PlacesResponse = Static<typeof PlacesResponse>;
