import { existsSync } from "node:fs";
import { extname, resolve } from "node:path";
import express from "express";
import { createApp } from "./app";
import { env } from "./config/env";
import { checkDatabase, prisma } from "./lib/prisma";
import { startDailySummaryWorker } from "./whatsapp/service";

async function start(): Promise<void> {
  await prisma.$connect();
  await checkDatabase();

  const api = createApp(checkDatabase, {
    db: prisma,
    session: { ttlMs: env.sessionTtlMs, secure: env.secureCookies },
  });
  const frontendDir = process.env.FRONTEND_DIST_DIR?.trim();
  const app = frontendDir ? createWebApp(frontendDir, api) : api;
  const server = app.listen(env.port, env.host, () => {
    console.info(`API disponível em http://${env.host}:${env.port}`);
  });
  const stopDailySummary = startDailySummaryWorker(prisma);

  server.on("error", () => {
    stopDailySummary();
    console.error(
      "Não foi possível abrir a porta da API. Verifique HOST e PORT.",
    );
    void prisma.$disconnect().finally(() => {
      process.exitCode = 1;
    });
  });

  let shuttingDown = false;

  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    stopDailySummary();

    const timeout = setTimeout(() => {
      console.error("O encerramento da API excedeu o tempo limite.");
      server.closeAllConnections();
      process.exit(1);
    }, 10_000);
    timeout.unref();

    server.close(() => {
      void prisma.$disconnect().then(
        () => {
          clearTimeout(timeout);
          process.exitCode = 0;
        },
        () => {
          clearTimeout(timeout);
          process.exitCode = 1;
        },
      );
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

function createWebApp(frontendDir: string, api: express.Express) {
  const directory = resolve(frontendDir);
  const index = resolve(directory, "index.html");
  if (!existsSync(index)) {
    console.error("O frontend compilado não foi encontrado em FRONTEND_DIST_DIR.");
    throw new Error("Frontend indisponível.");
  }
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", api);
  app.use(express.static(directory, { index: false }));
  app.get("/{*path}", (request, response, next) => {
    if (extname(request.path) || !request.accepts("html")) return next();
    response.set("Cache-Control", "no-cache").sendFile(index);
  });
  return app;
}

void start().catch(async () => {
  console.error(
    "Não foi possível iniciar a API. Verifique a configuração e o PostgreSQL.",
  );
  await prisma.$disconnect();
  process.exitCode = 1;
});
