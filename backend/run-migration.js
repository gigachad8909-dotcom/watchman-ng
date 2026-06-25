const { Pool } = require('pg');
require('dotenv').config();
const fs = require('fs');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

const sql = fs.readFileSync('personnel-schema.sql', 'utf8');

pool.query(sql)
  .then(() => {
    console.log('✅ Personnel schema migration complete');
    process.exit(0);
  })
  .catch(err => {
    console.error('❌ Migration error:', err);
    process.exit(1);
  });
