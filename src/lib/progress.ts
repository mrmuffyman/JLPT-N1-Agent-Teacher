import { getDb } from "./db";
import type { Progress, ProgressSummary, Section, SectionProgress } from "@/types";

const REVIEW_GAP_FIRST = 5;
const REVIEW_GAP_REPEAT = 3;

export function recordAnswer(
  questionId: number,
  userAnswer: string,
  isCorrect: boolean
): void {
  const db = getDb();

  // Count how many times this question has been answered incorrectly
  const prev = db
    .prepare<[number], { attempts: number }>(
      `SELECT COUNT(*) as attempts FROM progress
       WHERE question_id = ? AND is_correct = 0`
    )
    .get(questionId);

  const attempts = (prev?.attempts ?? 0) + (isCorrect ? 0 : 1);

  // Calculate next_review for wrong answers based on question count gap
  let nextReview: string | null = null;
  if (!isCorrect) {
    const gap = attempts > 1 ? REVIEW_GAP_REPEAT : REVIEW_GAP_FIRST;
    // Use a count-based gap approximated by time: ~30 seconds per question
    nextReview = `datetime('now', '+${gap * 30} seconds')`;
  }

  if (nextReview) {
    db.prepare(
      `INSERT INTO progress (question_id, user_answer, is_correct, attempts, next_review)
       VALUES (?, ?, ?, ?, ${nextReview})`
    ).run(questionId, userAnswer, isCorrect ? 1 : 0, attempts);
  } else {
    db.prepare(
      `INSERT INTO progress (question_id, user_answer, is_correct, attempts, next_review)
       VALUES (?, ?, ?, ?, NULL)`
    ).run(questionId, userAnswer, isCorrect ? 1 : 0, attempts);
  }

  // Clear any pending reviews if answered correctly
  if (isCorrect) {
    db.prepare(
      `UPDATE progress SET next_review = NULL
       WHERE question_id = ? AND next_review IS NOT NULL`
    ).run(questionId);
  }
}

function getSectionProgress(section: Section): SectionProgress {
  const db = getDb();

  const total = db
    .prepare<[string], { count: number }>(
      `SELECT COUNT(*) as count FROM questions WHERE section = ?`
    )
    .get(section);

  const attempted = db
    .prepare<[string], { count: number }>(
      `SELECT COUNT(DISTINCT p.question_id) as count
       FROM progress p
       INNER JOIN questions q ON q.id = p.question_id
       WHERE q.section = ?`
    )
    .get(section);

  const correct = db
    .prepare<[string], { count: number }>(
      `SELECT COUNT(DISTINCT p.question_id) as count
       FROM progress p
       INNER JOIN questions q ON q.id = p.question_id
       WHERE q.section = ? AND p.is_correct = 1`
    )
    .get(section);

  const totalCount = total?.count ?? 0;
  const attemptedCount = attempted?.count ?? 0;
  const correctCount = correct?.count ?? 0;

  return {
    total: totalCount,
    attempted: attemptedCount,
    correct: correctCount,
    accuracy: attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0,
  };
}

export function getProgressSummary(): ProgressSummary {
  return {
    grammar: getSectionProgress("grammar"),
    vocab: getSectionProgress("vocab"),
    reading: getSectionProgress("reading"),
  };
}

export function getWeakAreas(): string[] {
  const db = getDb();

  const rows = db
    .prepare<[], { tags: string }>(
      `SELECT q.tags FROM questions q
       INNER JOIN progress p ON p.question_id = q.id
       WHERE p.is_correct = 0 AND q.tags IS NOT NULL
       GROUP BY q.id
       HAVING SUM(CASE WHEN p.is_correct = 1 THEN 1 ELSE 0 END) = 0`
    )
    .all();

  const tagCounts = new Map<string, number>();
  for (const row of rows) {
    const tags: string[] = JSON.parse(row.tags);
    for (const tag of tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag]) => tag);
}

export function resetProgress(): void {
  const db = getDb();
  db.prepare("DELETE FROM progress").run();
}
