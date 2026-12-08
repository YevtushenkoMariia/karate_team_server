export const API_PREFIX = "/api/v1";

/**
 * Префікси модулів. Ідентифікатор користувача більше не йде у шляху:
 * свої дані віддає /me, чужі — /members/:userId, а хто саме питає,
 * сервер бере з токена.
 */
export const MODULE_PREFIXES = {
  identity: `${API_PREFIX}/auth`,
  members: API_PREFIX,
  groups: `${API_PREFIX}/groups`,
  locations: `${API_PREFIX}/location`,
  training: `${API_PREFIX}/training`,
} as const;
