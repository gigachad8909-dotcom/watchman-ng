const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'openwatch_ng',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || ''
});

async function fixPermissions() {
  try {
    await pool.query('GRANT ALL ON TABLE users TO postgres');
    await pool.query('GRANT ALL ON TABLE users TO PUBLIC');
    console.log('✓ Permissions granted on users table');
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('✗ Failed:', err);
    await pool.end();
    process.exit(1);
  }
}

fixPermissions();
