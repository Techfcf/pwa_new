const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5001;

// Middleware
app.use(cors());
app.use(express.json());

// Database Connection
const pool = new Pool({
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'my_database',
    password: process.env.DB_PASSWORD || 'postgres',
    port: process.env.DB_PORT || 5432,
});

// Check DB Connection & Initialize Table
const initDB = async () => {
    try {
        const res = await pool.query('SELECT NOW()');
        console.log('✅ Database connected at:', res.rows[0].now);
        
        // Auto-create farmer_data table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS farmer_data (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100),
                village VARCHAR(100),
                area DECIMAL,
                tree_type VARCHAR(50),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        // Auto-create documents table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS documents (
                id SERIAL PRIMARY KEY,
                title VARCHAR(200) NOT NULL,
                description TEXT,
                file_url TEXT,
                category VARCHAR(50),
                uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log('✅ Tables "farmer_data" and "documents" are ready');
    } catch (err) {
        console.error('❌ Database initialization error:', err.stack);
    }
};
initDB();

// API Endpoints
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', message: 'Backend is running and connected to Postgres!' });
});

// Fetch Farmer Data
app.get('/api/farmers', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM farmer_data ORDER BY created_at DESC');
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching farmers:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Fetch Documents
app.get('/api/documents', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM documents ORDER BY uploaded_at DESC');
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching documents:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
