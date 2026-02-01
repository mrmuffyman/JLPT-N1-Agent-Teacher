import Database from "better-sqlite3";
import path from "path";

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;

  const dbPath = path.join(process.cwd(), "jlpt-n1.db");
  db = new Database(dbPath);

  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  initSchema(db);

  return db;
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS questions (
      id             INTEGER PRIMARY KEY,
      section        TEXT NOT NULL,
      subsection     TEXT,
      passage        TEXT,
      question_text  TEXT NOT NULL,
      options        TEXT NOT NULL,
      correct_answer TEXT NOT NULL,
      explanation    TEXT,
      tags           TEXT,
      difficulty     INTEGER DEFAULT 3
    );

    CREATE TABLE IF NOT EXISTS progress (
      id            INTEGER PRIMARY KEY,
      question_id   INTEGER NOT NULL REFERENCES questions(id),
      answered_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
      user_answer   TEXT NOT NULL,
      is_correct    BOOLEAN NOT NULL,
      attempts      INTEGER DEFAULT 1,
      next_review   DATETIME,
      UNIQUE(question_id, answered_at)
    );

    CREATE TABLE IF NOT EXISTS chat_history (
      id            INTEGER PRIMARY KEY,
      role          TEXT NOT NULL,
      content       TEXT NOT NULL,
      timestamp     DATETIME DEFAULT CURRENT_TIMESTAMP,
      question_id   INTEGER REFERENCES questions(id)
    );

    CREATE INDEX IF NOT EXISTS idx_progress_question ON progress(question_id);
    CREATE INDEX IF NOT EXISTS idx_progress_review ON progress(next_review);
    CREATE INDEX IF NOT EXISTS idx_questions_section ON questions(section);
  `);
}
