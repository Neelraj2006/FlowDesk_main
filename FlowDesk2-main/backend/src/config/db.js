import pg from 'pg';

console.log("POSTGRES_URL EXISTS:", !!process.env.POSTGRES_URL);

export const pool = new pg.Pool({
  connectionString: process.env.POSTGRES_URL,
  max: process.env.VERCEL ? 3 : 10
});