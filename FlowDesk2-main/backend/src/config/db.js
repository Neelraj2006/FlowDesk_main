import pg from 'pg';
// Small pool: serverless functions open many short-lived instances.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: process.env.VERCEL ? 3 : 10 });
