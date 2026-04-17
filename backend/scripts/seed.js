const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { Client } = require('pg');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function seedData() {
  const connectionString = process.env.SUPABASE_DB_URL;

  if (!connectionString) {
    throw new Error('SUPABASE_DB_URL is required to seed data.');
  }

  const seedPath = path.resolve(__dirname, '../supabase/seeds.sql');
  const sql = fs.readFileSync(seedPath, 'utf8');
  const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

  await client.connect();

  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query('COMMIT');
    // eslint-disable-next-line no-console
    console.log('Seed data inserted successfully.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

seedData().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('Failed to seed data:', error.message);
  process.exit(1);
});