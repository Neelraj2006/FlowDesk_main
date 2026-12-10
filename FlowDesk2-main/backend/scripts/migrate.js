import fs from 'node:fs'; import path from 'node:path';
import { pool } from '../src/config/db.js';
const dir = path.resolve('migrations');
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  await pool.query(fs.readFileSync(path.join(dir, f), 'utf8'));
  console.log('applied', f);
}
await pool.end();
