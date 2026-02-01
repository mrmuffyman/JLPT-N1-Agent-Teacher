import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const dbPath = path.join(process.cwd(), "jlpt-n1.db");
const dataDir = path.join(process.cwd(), "src", "data");

interface SeedQuestion {
  section: string;
  subsection?: string;
  passage?: string;
  question_text: string;
  options: string[];
  correct_answer: string;
  explanation?: string;
  tags?: string[];
  difficulty?: number;
}

function seed() {
  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  // Create tables if they don't exist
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
  `);

  // Clear existing questions for a clean re-seed
  db.exec(`DELETE FROM progress`);
  db.exec(`DELETE FROM chat_history`);
  db.exec(`DELETE FROM questions`);

  const insert = db.prepare(`
    INSERT INTO questions (section, subsection, passage, question_text, options, correct_answer, explanation, tags, difficulty)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const files = ["grammar.json", "vocab.json", "reading.json"];
  let totalInserted = 0;

  for (const file of files) {
    const filePath = path.join(dataDir, file);
    if (!fs.existsSync(filePath)) {
      console.log(`  Skipping ${file} (not found)`);
      continue;
    }

    const raw = fs.readFileSync(filePath, "utf-8");
    const questions: SeedQuestion[] = JSON.parse(raw);

    for (const q of questions) {
      insert.run(
        q.section,
        q.subsection ?? null,
        q.passage ?? null,
        q.question_text,
        JSON.stringify(q.options),
        q.correct_answer,
        q.explanation ?? null,
        q.tags ? JSON.stringify(q.tags) : null,
        q.difficulty ?? 3
      );
      totalInserted++;
    }

    console.log(`  Loaded ${questions.length} questions from ${file}`);
  }

  console.log(`\nSeeded ${totalInserted} total questions into ${dbPath}`);

  // Print summary
  const counts = db
    .prepare(`SELECT section, COUNT(*) as count FROM questions GROUP BY section`)
    .all() as { section: string; count: number }[];

  for (const row of counts) {
    console.log(`  ${row.section}: ${row.count}`);
  }

  db.close();
}

seed();
