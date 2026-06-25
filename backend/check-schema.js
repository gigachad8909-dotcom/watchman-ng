const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://watchman:Watchman2024@localhost:5432/watchman_ng' });

pool.query("SELECT column_name FROM information_schema.columns WHERE table_name='personnel' ORDER BY ordinal_position")
  .then(res => {
    console.log('Personnel table columns:', res.rows.map(r => r.column_name).join(', '));
    pool.end();
  })
  .catch(err => {
    console.error('Error:', err.message);
    pool.end();
  });
