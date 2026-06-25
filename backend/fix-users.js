const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'openwatch_ng',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || ''
});

async function fixUsers() {
  try {
    // Hash passwords
    const adminHash = await bcrypt.hash('admin123', 10);
    const analystHash = await bcrypt.hash('analyst123', 10);

    // Delete existing test users
    await pool.query("DELETE FROM users WHERE email IN ('admin@openwatch.ng', 'analyst@openwatch.ng')");

    // Insert with proper hashes
    await pool.query(
      'INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4)',
      ['admin@openwatch.ng', adminHash, 'System Administrator', 'admin']
    );

    await pool.query(
      'INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4)',
      ['analyst@openwatch.ng', analystHash, 'Security Analyst', 'analyst']
    );

    console.log('✓ Default users created successfully');
    console.log('  Admin: admin@openwatch.ng / admin123');
    console.log('  Analyst: analyst@openwatch.ng / analyst123');

    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('✗ Failed:', err);
    await pool.end();
    process.exit(1);
  }
}

fixUsers();
