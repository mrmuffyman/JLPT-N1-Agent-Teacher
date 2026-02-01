import { getDb } from "./db";
import type { ChatMessage } from "@/types";

export function saveChatMessage(
  role: "user" | "assistant",
  content: string,
  questionId?: number | null
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO chat_history (role, content, question_id) VALUES (?, ?, ?)`
  ).run(role, content, questionId ?? null);
}

export function getRecentChatHistory(limit: number = 20): ChatMessage[] {
  const db = getDb();
  const rows = db
    .prepare<[number], ChatMessage>(
      `SELECT id, role, content, timestamp, question_id
       FROM chat_history
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit);

  return rows.reverse();
}

export function clearChatHistory(): void {
  const db = getDb();
  db.prepare(`DELETE FROM chat_history`).run();
}
