import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client";
import { Prisma } from "../../generated/prisma/client";

export type Db = PrismaClient;
export type DbClient = Db | Prisma.TransactionClient;

export function createDb(connectionString: string): Db {
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

/**
 * Порушення unique-індексу (P2002). Типова причина — два паралельні
 * запити створюють той самий запис: перший встигає, другий отримує
 * цю помилку, і йому достатньо перечитати вже створений рядок.
 */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export function runInTransaction<T>(
  db: Db,
  operation: (tx: DbClient) => Promise<T>,
): Promise<T> {
  return db.$transaction(operation);
}
