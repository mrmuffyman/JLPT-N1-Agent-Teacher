export type Section = "grammar" | "vocab" | "reading";

export interface Question {
  id: number;
  section: Section;
  subsection: string | null;
  passage: string | null;
  question_text: string;
  options: string[];
  correct_answer: string;
  explanation: string | null;
  tags: string[];
  difficulty: number;
}

export interface QuestionRow {
  id: number;
  section: string;
  subsection: string | null;
  passage: string | null;
  question_text: string;
  options: string; // JSON string
  correct_answer: string;
  explanation: string | null;
  tags: string | null; // JSON string
  difficulty: number;
}

export interface Progress {
  id: number;
  question_id: number;
  answered_at: string;
  user_answer: string;
  is_correct: number; // SQLite boolean (0/1)
  attempts: number;
  next_review: string | null;
}

export interface ChatMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  question_id?: number | null;
}

export interface ProgressSummary {
  grammar: SectionProgress;
  vocab: SectionProgress;
  reading: SectionProgress;
}

export interface SectionProgress {
  total: number;
  attempted: number;
  correct: number;
  accuracy: number;
}
