import pg from 'pg';

console.log("DATABASE_URL:", process.env.DATABASE_URL);
console.log("POSTGRES_URL:", process.env.POSTGRES_URL);

export const pool = new pg.Pool({
  connectionString: process.env.POSTGRES_URL || process.env.DATABASE_URL,
  max: process.env.VERCEL ? 3 : 10
});

pool.on('error', (err) => {
  console.error('POOL ERROR:', err);
});