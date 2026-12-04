import type { Knex } from "knex";
import dotenv from "dotenv";

dotenv.config();

function resolveTestConnection(): string {
  if (process.env.TEST_DATABASE_URL) {
    return process.env.TEST_DATABASE_URL;
  }
  if (process.env.DATABASE_URL) {
    try {
      const parsed = new URL(process.env.DATABASE_URL);
      const dbName = parsed.pathname.replace(/^\//, "");
      if (!dbName.endsWith("_test")) {
        parsed.pathname = "/manufacturing_db_test";
      }
      return parsed.toString();
    } catch {
      // fallback below
    }
  }
  return "postgres://postgres:postgres@localhost:5432/manufacturing_db_test";
}

const config: { [key: string]: Knex.Config } = {
  development: {
    client: "postgresql",
    connection: process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/manufacturing_db",
    acquireConnectionTimeout: 5000,
    pool: {
      min: 2,
      max: 10,
      idleTimeoutMillis: 30000,
      acquireTimeoutMillis: 5000,
    },
    migrations: {
      tableName: "knex_migrations",
      directory: "./db/migrations"
    },
    seeds: {
      directory: "./db/seeds"
    }
  },
  test: {
    client: "postgresql",
    connection: resolveTestConnection(),
    acquireConnectionTimeout: 5000,
    pool: {
      min: 1,
      max: 10,
      idleTimeoutMillis: 10000,
      acquireTimeoutMillis: 5000,
    },
    migrations: {
      tableName: "knex_migrations",
      directory: "./db/migrations"
    },
    seeds: {
      directory: "./db/seeds"
    }
  },
  production: {
    client: "postgresql",
    connection: process.env.DATABASE_URL,
    acquireConnectionTimeout: 5000,
    pool: {
      min: 2,
      max: 10,
      idleTimeoutMillis: 30000,
      acquireTimeoutMillis: 5000,
    },
    migrations: {
      tableName: "knex_migrations",
      directory: "./db/migrations"
    },
    seeds: {
      directory: "./db/seeds"
    }
  }
};

export default config;
