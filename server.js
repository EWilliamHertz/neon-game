// server.js
require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const path = require('path');
const cors = require('cors');
const bcrypt = require('bcrypt'); // NEW: Password encryption

const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Initialize Database Schema
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS players (
      id SERIAL PRIMARY KEY,
      username VARCHAR(50) UNIQUE NOT NULL,
      password VARCHAR(100) NOT NULL,
      score BIGINT DEFAULT 0,
      auto_pulse INT DEFAULT 0,
      overclock INT DEFAULT 1,
      cpu_cores INT DEFAULT 0,
      crit_chance INT DEFAULT 0,
      prestige_level INT DEFAULT 0
    );
    ALTER TABLE players ADD COLUMN IF NOT EXISTS last_saved TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
    ALTER TABLE players ADD COLUMN IF NOT EXISTS plasma_fingers INT DEFAULT 0;
    ALTER TABLE players ADD COLUMN IF NOT EXISTS ai_subroutines INT DEFAULT 0;
    ALTER TABLE players ADD COLUMN IF NOT EXISTS dyson_swarm INT DEFAULT 0;
  `);
}
initDB();

// --- AUTHENTICATION ---
app.post('/api/register', async (req, res) => {
  const { username, password } = req.body;
  try {
    // Hash the password before saving!
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const result = await pool.query(
      'INSERT INTO players (username, password) VALUES ($1, $2) RETURNING id, username, score, auto_pulse, overclock, cpu_cores, crit_chance, prestige_level',
      [username, hashedPassword]
    );
    res.json({ success: true, user: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'Username already exists' });
    res.status(500).json({ error: 'Database connection failed. Check .env' });
  }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM players WHERE username = $1', [username]);
    if (result.rows.length === 0) return res.status(401).json({ error: 'Invalid credentials' });
    
    const user = result.rows[0];
    
    // Compare typed password with hashed database password
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });

    delete user.password; 
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- GAME LOGIC ---
app.post('/api/save', async (req, res) => {
  const { id, score, auto_pulse, overclock, cpu_cores, crit_chance, prestige_level } = req.body;
  if (!id) return res.status(400).json({ error: 'Missing user ID' });
  
  try {
    // Update the timestamp on every save
    await pool.query(
      'UPDATE players SET score = $1, auto_pulse = $2, overclock = $3, cpu_cores = $4, crit_chance = $5, prestige_level = $6, last_saved = CURRENT_TIMESTAMP WHERE id = $7',
      [score, auto_pulse, overclock, cpu_cores, crit_chance, prestige_level, id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/leaderboard', async (req, res) => {
  try {
    const result = await pool.query('SELECT username, score, prestige_level FROM players ORDER BY prestige_level DESC, score DESC LIMIT 10');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => { console.log(`Game server running on port ${PORT}`); });