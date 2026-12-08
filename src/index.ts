import "dotenv/config";
import { loadConfig } from "./config";
import { buildApp } from "./app";

/** Інстанс Fastify з усіма декораторами, які додає buildApp. */
type App = Awaited<ReturnType<typeof buildApp>>;

const SHUTDOWN_SIGNALS = ["SIGTERM", "SIGINT"] as const;

/**
 * Акуратне завершення: Fastify дає дочекатися поточних запитів,
 * а onClose-хук закриває підключення до БД.
 */
function handleShutdownSignals(app: App) {
  for (const signal of SHUTDOWN_SIGNALS) {
    process.once(signal, () => {
      app.log.info({ signal }, "Shutting down");

      app.close().then(
        () => process.exit(0),
        (error: unknown) => {
          app.log.error({ err: error }, "Failed to shut down gracefully");
          process.exit(1);
        },
      );
    });
  }
}

const startServer = async () => {
  const config = loadConfig();
  const app = await buildApp(config);

  handleShutdownSignals(app);

  try {
    await app.listen({ port: config.port, host: "0.0.0.0" });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

void startServer();
