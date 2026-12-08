import bcrypt from "bcryptjs";
import * as jwt from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { role_type, user_status_type } from "../src/generated/prisma/client";
import {
  AuthService,
  type RegistrationRunner,
} from "../src/modules/identity/auth.service";
import { RegisterBody } from "../src/modules/identity/auth.schemas";
import { UserRegistered } from "../src/modules/identity/identity.events";
import type {
  AuthUserStore,
  CreateUserData,
  RefreshTokenStore,
} from "../src/modules/identity/identity.types";
import {
  BadRequestError,
  type DbClient,
  EventBus,
  ForbiddenError,
  logger,
  UnauthorizedError,
} from "../src/shared";

const secret = "unit-test-secret";
const registration: RegisterBody = {
  role: "SPORTSMAN",
  name: "Test",
  surname: "Athlete",
  email: "athlete@example.com",
  password: "password123",
  confirmPassword: "password123",
};

function createService() {
  let savedUser: Awaited<ReturnType<AuthUserStore["findByEmail"]>> = null;
  const setStatus = (status: user_status_type) => {
    if (savedUser) {
      savedUser = { ...savedUser, status };
    }
  };
  let createdPassword: string | undefined;
  const create = vi.fn(async (data: CreateUserData) => {
    createdPassword = data.password;
    savedUser = {
      ...data,
      id: "00000000-0000-4000-8000-000000000001",
      gender: null,
      phone_number: null,
      birth_date: null,
      status: user_status_type.VERIFYING,
      created_at: new Date(),
      updated_at: new Date(),
      email_verified: false,
    };
    return savedUser;
  });
  const store: AuthUserStore = {
    findByEmail: vi.fn(async () => savedUser),
    findById: vi.fn(async () => savedUser),
    create,
  };

  // Просте сховище refresh-токенів у памʼяті.
  const refreshTokens = new Map<
    string,
    { userId: string; expiresAt: Date; revoked: boolean }
  >();
  const refreshStore: RefreshTokenStore = {
    create: async (userId, tokenHash, expiresAt) => {
      refreshTokens.set(tokenHash, { userId, expiresAt, revoked: false });
    },
    findActive: async (tokenHash) => {
      const record = refreshTokens.get(tokenHash);
      if (!record || record.revoked || record.expiresAt <= new Date()) {
        return null;
      }
      return { id: tokenHash, userId: record.userId };
    },
    revoke: async (tokenHash) => {
      const record = refreshTokens.get(tokenHash);
      if (record) {
        record.revoked = true;
      }
    },
    revokeAllForUser: async (userId) => {
      for (const record of refreshTokens.values()) {
        if (record.userId === userId) {
          record.revoked = true;
        }
      }
    },
  };

  const events = new EventBus(logger);

  // Псевдотранзакція: якщо операція впала, «відкочуємо» створеного
  // користувача — так само, як це зробила б справжня транзакція.
  const runRegistration: RegistrationRunner = async (operation) => {
    const snapshot = savedUser;

    try {
      return await operation({ users: store, tx: {} as DbClient });
    } catch (error) {
      savedUser = snapshot;
      throw error;
    }
  };

  const service = new AuthService(
    store,
    refreshStore,
    events,
    {
      secret,
      expiresIn: "1h",
      refreshTtlDays: 30,
    },
    runRegistration,
  );

  return {
    service,
    store,
    events,
    create,
    setStatus,
    getCreatedPassword: () => createdPassword,
  };
}

describe("AuthService", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("не створює користувача, якщо обов'язковий підписник упав", async () => {
    const { service, events, store } = createService();

    events.subscribeInTransaction(UserRegistered, async () => {
      throw new Error("profile creation failed");
    });

    await expect(service.register(registration)).rejects.toThrow(
      "profile creation failed",
    );

    // Акаунт без профілю — гірше, ніж відсутній акаунт: транзакція
    // відкотила і користувача.
    await expect(store.findByEmail(registration.email)).resolves.toBeNull();
  });

  it("registers a user with a hashed password and publishes the event", async () => {
    const { service, events, create, getCreatedPassword } = createService();
    const published: Array<{ userId: string; role: role_type }> = [];
    events.subscribeInTransaction(UserRegistered, async (event) => {
      published.push(event);
    });

    const result = await service.register(registration);

    expect(create).toHaveBeenCalledOnce();
    const storedPassword = getCreatedPassword();
    if (!storedPassword) {
      throw new Error("User was created without a password hash");
    }
    expect(await bcrypt.compare(registration.password, storedPassword)).toBe(
      true,
    );
    expect(result.user).not.toHaveProperty("password");
    expect(jwt.verify(result.token, secret)).toMatchObject({
      id: result.user.id,
      email: registration.email,
      role: role_type.SPORTSMAN,
    });
    expect(published).toEqual([
      { userId: result.user.id, role: role_type.SPORTSMAN },
    ]);
  });

  it("rejects mismatched passwords without creating an account", async () => {
    const { service, create } = createService();

    await expect(
      service.register({ ...registration, confirmPassword: "different123" }),
    ).rejects.toBeInstanceOf(BadRequestError);

    expect(create).not.toHaveBeenCalled();
  });

  it("returns the same authentication error for an unknown email", async () => {
    const { service } = createService();

    await expect(
      service.login({
        email: registration.email,
        password: registration.password,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("lets a user with the default status log in", async () => {
    const { service } = createService();
    await service.register(registration);

    const result = await service.login({
      email: registration.email,
      password: registration.password,
    });

    expect(result.token).toBeTypeOf("string");
  });

  it("refuses to log in a blocked account", async () => {
    const { service, setStatus } = createService();
    await service.register(registration);
    setStatus(user_status_type.BLOCKED);

    await expect(
      service.login({
        email: registration.email,
        password: registration.password,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rotates the refresh token and revokes the previous one", async () => {
    const { service } = createService();
    const registered = await service.register(registration);

    const refreshed = await service.refresh(registered.refreshToken);

    expect(refreshed.refreshToken).not.toBe(registered.refreshToken);
    expect(refreshed.token).toBeTypeOf("string");

    // Старий токен після ротації вже не працює.
    await expect(
      service.refresh(registered.refreshToken),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("refuses an unknown refresh token", async () => {
    const { service } = createService();
    await service.register(registration);

    await expect(service.refresh("not-a-token")).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it("logout makes the refresh token unusable", async () => {
    const { service } = createService();
    const registered = await service.register(registration);

    await service.logout(registered.refreshToken);

    await expect(
      service.refresh(registered.refreshToken),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
