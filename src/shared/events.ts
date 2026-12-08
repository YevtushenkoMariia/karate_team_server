import type { Logger } from "pino";

import type { DbClient } from "./db";

// A typed event "name tag". The payload type lives only at compile time.
export type DomainEvent<TPayload> = {
  readonly name: string;
  readonly __payload?: TPayload;
};

export function defineEvent<TPayload>(name: string): DomainEvent<TPayload> {
  return { name };
}

type Handler<TPayload> = (payload: TPayload) => Promise<void> | void;

/**
 * Обробник, який мусить виконатися разом із подією: отримує ту саму
 * транзакцію й може її завалити. Для реакцій, без яких стан системи
 * стає неконсистентним (користувач без профілю, наприклад).
 */
export type TransactionalHandler<TPayload> = (
  payload: TPayload,
  tx: DbClient,
) => Promise<void>;

// In-process event bus used for communication between modules that must not
// depend on each other directly. Can later be swapped for a message broker.
export class EventBus {
  private readonly handlers = new Map<string, Handler<any>[]>();
  private readonly transactionalHandlers = new Map<
    string,
    TransactionalHandler<any>[]
  >();

  constructor(private readonly logger: Logger) {}

  subscribe<TPayload>(
    event: DomainEvent<TPayload>,
    handler: Handler<TPayload>,
  ) {
    const list = this.handlers.get(event.name) ?? [];
    list.push(handler);
    this.handlers.set(event.name, list);
  }

  /**
   * Підписка в межах транзакції публікатора: помилка тут скасовує всю
   * операцію, тому сюди йдуть лише обов'язкові реакції.
   */
  subscribeInTransaction<TPayload>(
    event: DomainEvent<TPayload>,
    handler: TransactionalHandler<TPayload>,
  ) {
    const list = this.transactionalHandlers.get(event.name) ?? [];
    list.push(handler);
    this.transactionalHandlers.set(event.name, list);
  }

  /**
   * Публікація всередині транзакції. На відміну від publish, помилку
   * обробника не ковтає: або всі реакції відпрацювали, або транзакція
   * відкотилася разом із самою подією.
   */
  async publishInTransaction<TPayload>(
    event: DomainEvent<TPayload>,
    payload: TPayload,
    tx: DbClient,
  ) {
    for (const handler of this.transactionalHandlers.get(event.name) ?? []) {
      await handler(payload, tx);
    }
  }

  async publish<TPayload>(event: DomainEvent<TPayload>, payload: TPayload) {
    for (const handler of this.handlers.get(event.name) ?? []) {
      try {
        await handler(payload);
      } catch (error) {
        // A failing subscriber must not break the publisher's use case.
        this.logger.error(
          { err: error, event: event.name },
          "Event handler failed",
        );
      }
    }
  }
}
