import dotenv from "dotenv";
dotenv.config();

import { validateStartupConfig, getSafeConfigSummary } from "./config/env";
import { logger } from "./utils/logger";
import db, { closeDatabaseConnection } from "./db";
import app from "./app";
import { setDemoSeedStatus } from "./controllers/health.controller";
import { seed as seedRolesAndAdmin } from "../db/seeds/01_roles_and_admin";
import { seed as seedTestUsers } from "../db/seeds/02_test_users";
import { seed as seedDemoMasterData } from "../db/seeds/03_demo_master_data";

// 1. Validate environment configuration before booting
try {
  validateStartupConfig();
  logger.info("startup_config_validated", getSafeConfigSummary());
} catch (err: any) {
  logger.error("startup_config_validation_failed", { errorMessage: err.message });
  process.exit(1);
}

const PORT = Number(process.env.PORT) || 3001;
let server: any = null;

async function runDemoBootstrapIfEligible(): Promise<void> {
  if (process.env.SEED_DEMO_DATA === "false" || process.env.NODE_ENV === "test") {
    setDemoSeedStatus("disabled");
    return;
  }

  try {
    const explicit = process.env.SEED_DEMO_DATA === "true";

    if (!explicit) {
      const [demoAdmin, demoManager, demoSuperuser, demoMat, poRow, prodoRow] = await Promise.all([
        db("users").where({ email: "admin@mfg.com" }).first(),
        db("users").where({ email: "manager@mfg.com" }).first(),
        db("users").where({ email: "superuser@mfg.com" }).first(),
        db("materials").where({ sku: "MAT-COP-001" }).first(),
        db("purchase_orders").count("id as count").first(),
        db("production_orders").count("id as count").first(),
      ]);

      if (!demoAdmin || !demoMat) {
        setDemoSeedStatus("skipped_non_demo");
        return;
      }
      if (!demoManager || !demoSuperuser) {
        await seedRolesAndAdmin(db);
        await seedTestUsers(db);
      }
      if (Number(poRow?.count || 0) > 0 && Number(prodoRow?.count || 0) > 0) {
        setDemoSeedStatus("already_populated");
        return;
      }
    }

    await seedRolesAndAdmin(db);
    await seedTestUsers(db);
    await seedDemoMasterData(db);
    setDemoSeedStatus("applied");
    logger.info("database_demo_seeds_verified");
  } catch (err: any) {
    setDemoSeedStatus("failed");
    logger.error("database_demo_seed_failed", { errorMessage: err.message });
  }
}

// 2. Bootstrap database migrations, optional seeds, and start HTTP server
async function bootstrap() {
  try {
    const [batchNo, log] = await db.migrate.latest();
    if (log && log.length > 0) {
      logger.info("database_migrations_applied", { batchNo, migrations: log });
    }
  } catch (err: any) {
    logger.error("database_migration_failed", { errorMessage: err.message });
  }

  await runDemoBootstrapIfEligible();

  server = app.listen(PORT, () => {
    logger.info("server_started", {
      port: PORT,
      url: `http://localhost:${PORT}`,
      nodeEnv: process.env.NODE_ENV || "development",
    });
  });
}

bootstrap();

// 3. Graceful shutdown orchestration
let isShuttingDown = false;

export async function gracefulShutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    logger.warn("shutdown_already_in_progress", { signal });
    return;
  }
  isShuttingDown = true;
  logger.info("graceful_shutdown_initiated", { signal });

  // Forceful exit timer in case in-flight requests or sockets hang indefinitely
  const forceExitTimeout = setTimeout(() => {
    logger.error("graceful_shutdown_timeout", {
      message: "Forced process exit after shutdown timeout limit exceeded (10s)",
    });
    process.exit(1);
  }, 10000);
  forceExitTimeout.unref();

  try {
    // Stop accepting new HTTP requests
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((err: any) => {
          if (err) return reject(err);
          resolve();
        });
      });
      logger.info("http_server_closed");
    }

    // Close database connection pool
    await closeDatabaseConnection();

    logger.info("graceful_shutdown_complete");
    process.exit(0);
  } catch (err: any) {
    logger.error("graceful_shutdown_failed", { errorMessage: err.message });
    process.exit(1);
  }
}

// 4. Register process signal listeners
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

process.on("unhandledRejection", (reason: any) => {
  logger.error("unhandled_promise_rejection", {
    errorMessage: reason?.message || String(reason),
    stack: process.env.NODE_ENV !== "production" ? reason?.stack : undefined,
  });
});

process.on("uncaughtException", (err: Error) => {
  logger.error("uncaught_exception", {
    errorMessage: err.message,
    stack: process.env.NODE_ENV !== "production" ? err.stack : undefined,
  });
  gracefulShutdown("uncaughtException");
});

export { server };
