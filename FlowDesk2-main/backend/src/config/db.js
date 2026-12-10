import pg from 'pg';

console.log(
  "DATABASE_URL:",
  process.env.DATABASE_URL?.includes("localhost")
    ? "LOCALHOST"
    : process.env.DATABASE_URL
      ? "REMOTE_DATABASE"
      : "UNDEFINED"
);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: process.env.VERCEL ? 3 : 10
});