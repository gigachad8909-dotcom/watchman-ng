import { getPool } from './pool';
import { CREATE_INCIDENTS_TABLE_SQL, CREATE_REPORTS_TABLE_SQL } from '../models/incident';
import dotenv from 'dotenv';

dotenv.config();

async function migrate() {
  const pool = getPool();
  console.log('[Migrate] Running migrations...');
  try {
    await pool.query(CREATE_INCIDENTS_TABLE_SQL);
    await pool.query(CREATE_REPORTS_TABLE_SQL);
    console.log('[Migrate] ✓ All migrations applied');
  } catch (err) {
    console.error('[Migrate] ✗ Migration failed:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();
