const { Client } = require('pg');
require('dotenv').config();

const client = new Client({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

async function setup() {
    try {
        await client.connect();
        console.log('Connected to PostgreSQL');

        console.log('Creating farmer_data table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS farmer_data (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100),
                village VARCHAR(100),
                area DECIMAL,
                tree_type VARCHAR(50),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        console.log('Creating documents table...');
        await client.query(`
            CREATE TABLE IF NOT EXISTS documents (
                id SERIAL PRIMARY KEY,
                title VARCHAR(200) NOT NULL,
                description TEXT,
                file_url TEXT,
                category VARCHAR(50),
                uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        console.log('✅ Tables created successfully!');
    } catch (err) {
        console.error('❌ Error creating tables:', err.message);
    } finally {
        await client.end();
    }
}

setup();
