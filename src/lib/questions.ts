import { getDb } from "./db";
import type { Question, QuestionRow, Section } from "@/types";

function rowToQuestion(row: QuestionRow): Question {
  return {
    ...row,
    section: row.section as Section,
    options: JSON.parse(row.options),
    tags: row.tags ? JSON.parse(row.tags) : [],
  };
}

export function getNextQuestion(section: Section): Question | null {
  const db = getDb();

  // Priority 1: Questions due for review (got wrong previously)
  const reviewRow = db
    .prepare<[string], QuestionRow>(
      `SELECT q.* FROM questions q
       INNER JOIN progress p ON p.question_id = q.id
       WHERE q.section = ?
         AND p.next_review IS NOT NULL
         AND p.next_review <= datetime('now')
         AND p.is_correct = 0
       ORDER BY p.next_review ASC
       LIMIT 1`
    )
    .get(section);

  if (reviewRow) return rowToQuestion(reviewRow);

  if (section === "reading") {
    // For reading: never repeat a passage the user has seen
    const readingRow = db
      .prepare<[string], QuestionRow>(
        `SELECT q.* FROM questions q
         WHERE q.section = ?
           AND q.id NOT IN (
             SELECT DISTINCT p.question_id FROM progress p
             INNER JOIN questions q2 ON q2.id = p.question_id
             WHERE q2.section = 'reading'
           )
         ORDER BY RANDOM()
         LIMIT 1`
      )
      .get(section);

    return readingRow ? rowToQuestion(readingRow) : null;
  }

  // Priority 2: Unseen questions
  const unseenRow = db
    .prepare<[string], QuestionRow>(
      `SELECT q.* FROM questions q
       WHERE q.section = ?
         AND q.id NOT IN (SELECT question_id FROM progress)
       ORDER BY RANDOM()
       LIMIT 1`
    )
    .get(section);

  if (unseenRow) return rowToQuestion(unseenRow);

  // Fallback: return a random question from the section (all seen, none due for review)
  const fallbackRow = db
    .prepare<[string], QuestionRow>(
      `SELECT * FROM questions WHERE section = ? ORDER BY RANDOM() LIMIT 1`
    )
    .get(section);

  return fallbackRow ? rowToQuestion(fallbackRow) : null;
}

export function getQuestionById(id: number): Question | null {
  const db = getDb();
  const row = db
    .prepare<[number], QuestionRow>(`SELECT * FROM questions WHERE id = ?`)
    .get(id);
  return row ? rowToQuestion(row) : null;
}

export function getQuestionCount(): Record<Section, number> {
  const db = getDb();
  const rows = db
    .prepare<[], { section: string; count: number }>(
      `SELECT section, COUNT(*) as count FROM questions GROUP BY section`
    )
    .all();

  const counts: Record<Section, number> = { grammar: 0, vocab: 0, reading: 0 };
  for (const row of rows) {
    counts[row.section as Section] = row.count;
  }
  return counts;
}
