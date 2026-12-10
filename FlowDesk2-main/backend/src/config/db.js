import pg from 'pg';

console.log("DATABASE_URL VALUE:", process.env.DATABASE_URL);

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: process.env.VERCEL ? 3 : 10
});