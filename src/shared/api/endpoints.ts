export const API_PREFIX = "/api/v1";

export const MODULE_PREFIXES = {
  identity: `${API_PREFIX}/auth`,
  members: `${API_PREFIX}/user`,
  groups: `${API_PREFIX}/:userId/groups`,
  locations: `${API_PREFIX}/location`,
} as const;
