import postgres from "postgres";

const globalForSql = globalThis as unknown as { sql: postgres.Sql | undefined };

export const sql =
  globalForSql.sql ??
  postgres(process.env.DATABASE_URL!, {
    ssl: "require",
    max: 5,
    idle_timeout: 30,
  });

if (process.env.NODE_ENV !== "production") {
  globalForSql.sql = sql;
}

export type JSONValue = string | number | boolean | null | { [key: string]: JSONValue } | JSONValue[];