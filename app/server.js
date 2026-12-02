// API tối thiểu: health, db-check, notes (đọc/ghi để chứng minh volume)
const express = require("express");
const { Pool } = require("pg");

const app = express();
app.use(express.json());

// Kết nối DB bằng SERVICE NAME "db" (không dùng host port)
const pool = new Pool({
  host: process.env.DB_HOST || "db",
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

const APP_VERSION = process.env.APP_VERSION || "dev";

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id SERIAL PRIMARY KEY,
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    )`);
}

// Liveness: app còn sống -> 200
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "ai5gd2n08-app", version: APP_VERSION });
});

// Readiness: kết nối DB được -> 200, không được -> 503
app.get("/api/db-check", async (req, res) => {
  try {
    const r = await pool.query("SELECT now() AS db_time, current_database() AS db");
    res.json({ status: "ok", db: r.rows[0].db, db_time: r.rows[0].db_time });
  } catch (err) {
    console.error("db-check failed:", err.message);
    res.status(503).json({ status: "error", message: "cannot connect to database" });
  }
});

// Ghi dữ liệu
app.post("/api/notes", async (req, res) => {
  const content = (req.body && req.body.content || "").toString().slice(0, 500);
  if (!content) return res.status(400).json({ error: "content is required" });
  try {
    const r = await pool.query(
      "INSERT INTO notes(content) VALUES($1) RETURNING id, content, created_at",
      [content]
    );
    res.status(201).json(r.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "insert failed" });
  }
});

// Đọc dữ liệu
app.get("/api/notes", async (req, res) => {
  try {
    const r = await pool.query("SELECT id, content, created_at FROM notes ORDER BY id");
    res.json(r.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: "query failed" });
  }
});

const PORT = 3000;
initDb()
  .then(() => app.listen(PORT, () => console.log(`app listening on :${PORT} version=${APP_VERSION}`)))
  .catch((err) => {
    console.error("init db failed:", err.message);
    process.exit(1); // để Docker restart lại khi DB chưa sẵn sàng
  });
