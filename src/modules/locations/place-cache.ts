/**
 * Невеликий кеш довідників із терміном життя.
 *
 * Міста й клуби майже не змінюються, а читаються на кожному відкритті
 * профілю, тому тримати їх у памʼяті дешевше, ніж ходити в базу. Розмір
 * обмежений: кеш не має рости безмежно від випадкових id.
 */
export class PlaceCache<TValue> {
  private readonly entries = new Map<
    string,
    { value: TValue; until: number }
  >();

  constructor(
    private readonly ttlMs: number,
    private readonly maxSize: number,
  ) {}

  get(key: string): TValue | undefined {
    const entry = this.entries.get(key);

    if (!entry) {
      return undefined;
    }

    if (entry.until <= Date.now()) {
      this.entries.delete(key);

      return undefined;
    }

    return entry.value;
  }

  set(key: string, value: TValue): void {
    // Найстаріший ключ іде першим у Map — його й виселяємо.
    if (this.entries.size >= this.maxSize && !this.entries.has(key)) {
      const oldest = this.entries.keys().next();

      if (!oldest.done) {
        this.entries.delete(oldest.value);
      }
    }

    this.entries.set(key, { value, until: Date.now() + this.ttlMs });
  }

  delete(key: string): void {
    this.entries.delete(key);
  }

  get size(): number {
    return this.entries.size;
  }
}
