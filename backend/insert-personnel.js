const { Pool } = require('pg');
const pool = new Pool({ connectionString: 'postgresql://watchman:Watchman2024@localhost:5432/watchman_ng' });

async function insert() {
  try {
    const result = await pool.query(`
      INSERT INTO personnel (name, home_address, latitude, longitude, marital_status, family_size) VALUES
      ('Adewale Johnson', 'Victoria Island, Lagos', 6.4281, 3.4219, 'Married', 5),
      ('Chioma Nwosu', 'Lekki Phase 1, Lagos', 6.4474, 3.4739, 'Single', 1),
      ('Ibrahim Musa', 'Ikeja GRA, Lagos', 6.5833, 3.3500, 'Married', 4),
      ('Fatima Bello', 'Surulere, Lagos', 6.4969, 3.3614, 'Married', 6),
      ('Emeka Okafor', 'Yaba, Lagos', 6.5074, 3.3723, 'Single', 2),
      ('Aisha Usman', 'Maryland, Lagos', 6.5795, 3.3700, 'Married', 3),
      ('Tunde Adebayo', 'Ikoyi, Lagos', 6.4541, 3.4316, 'Married', 4),
      ('Ngozi Eze', 'Festac Town, Lagos', 6.4650, 3.2826, 'Single', 1),
      ('Yusuf Abdullahi', 'Apapa, Lagos', 6.4474, 3.3597, 'Married', 5),
      ('Blessing Okonkwo', 'Ajah, Lagos', 6.4667, 3.5667, 'Single', 2),
      ('Kunle Adeyemi', 'Victoria Island, Lagos', 6.4290, 3.4210, 'Married', 4),
      ('Amina Hassan', 'Lekki Phase 1, Lagos', 6.4480, 3.4750, 'Single', 1),
      ('Chukwudi Obi', 'Ikeja GRA, Lagos', 6.5840, 3.3510, 'Married', 3),
      ('Zainab Ibrahim', 'Surulere, Lagos', 6.4975, 3.3620, 'Married', 5),
      ('Oluwaseun Afolabi', 'Yaba, Lagos', 6.5080, 3.3730, 'Single', 1),
      ('Samuel Okoye', 'Abuja, FCT', 9.0765, 7.3986, 'Married', 4),
      ('Halima Mohammed', 'Kano', 12.0022, 8.5920, 'Married', 6),
      ('David Okoro', 'Port Harcourt', 4.8156, 7.0498, 'Single', 2)
      ON CONFLICT DO NOTHING
    `);
    console.log('Inserted', result.rowCount, 'rows');
    
    const count = await pool.query('SELECT COUNT(*) FROM personnel');
    console.log('Total personnel:', count.rows[0].count);
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await pool.end();
  }
}

insert();
