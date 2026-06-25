const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'openwatch_ng',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || ''
});

const sql = `
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL DEFAULT 'analyst' CHECK (role IN ('admin', 'analyst')),
  is_active BOOLEAN DEFAULT true,
  last_login TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

INSERT INTO users (email, password_hash, full_name, role)
VALUES (
  'admin@openwatch.ng',
  '$2b$10$rZ3qS8fKjZxvZ7X9K.N8.uGXqJ0pQGZfJ5Y8K7N8.uGXqJ0pQGZfJO',
  'System Administrator',
  'admin'
) ON CONFLICT (email) DO NOTHING;

INSERT INTO users (email, password_hash, full_name, role)
VALUES (
  'analyst@openwatch.ng',
  '$2b$10$rZ3qS8fKjZxvZ7X9K.N8.uGXqJ0pQGZfJ5Y8K7N8.uGXqJ0pQGZfJO',
  'Security Analyst',
  'analyst'
) ON CONFLICT (email) DO NOTHING;
`;

async function migrate() {
  try {
    await pool.query(sql);
    console.log('✓ Users table created successfully');
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('✗ Migration failed:', err);
    await pool.end();
    process.exit(1);
  }
}

migrate();
