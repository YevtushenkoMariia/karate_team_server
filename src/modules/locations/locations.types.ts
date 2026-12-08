export type Place = {
  id: string;
  name: string;
};

export type PlaceId = Pick<Place, "id">;
