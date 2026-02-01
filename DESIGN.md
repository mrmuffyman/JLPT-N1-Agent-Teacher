JLPT N1 Agent Teacher — Design Document

1. Project Overview

A web-based JLPT N1 study tutor that acts as a personal teacher. The user interacts through a chat interface, requesting practice questions across Grammar, Vocabulary/Kanji, and Reading Comprehension. The agent pulls questions from a pre-built database, explains answers in depth, and tracks the user's progress over time.

Powered by Google Gemini, with the user providing their own API key.
⸻
2. Sections & Question Types

Grammar
- Sentence completion (choose the correct grammar point)
- Error identification
- Sentence reordering
- Questions tagged by grammar point (e.g., ~ものなら, ~ないまでも)

Vocabulary / Kanji
- Word meaning (choose the correct definition)
- Kanji reading (choose the correct reading)
- Contextual usage (choose the word that fits the sentence)
- Questions tagged by JLPT N1 word/kanji lists

Reading Comprehension
- Short, mid, and long passages with multiple questions per passage
- Questions test inference, main idea, detail extraction, author intent
- Each passage is a unique unit — not repeated unless the user asks
⸻
3. Tech Stack
Layer	Technology
Framework	Next.js 14 (App Router)
Language	TypeScript
Styling	Tailwind CSS
Database	SQLite (via better-sqlite3)
LLM	Google Gemini API
State	React Context / zustand
Deployment	Local (npm run dev)
⸻
4. Architecture

┌─────────────────────────────────────────────┐
│                 Browser (UI)                │
│  Chat Interface  |  Question Display Panel  │
└──────────────────┬──────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────┐
│            Next.js API Routes               │
│                                             │
│  /api/chat      — handles chat messages     │
│  /api/questions  — fetches questions        │
│  /api/progress   — reads/writes progress    │
│  /api/settings   — manages API key          │
└──────┬──────────────┬───────────────────────┘
       │              │
       ▼              ▼
┌────────────┐  ┌──────────────┐
│  Gemini    │  │   SQLite DB  │
│  API       │  │              │
│            │  │  questions   │
│  (agent    │  │  progress    │
│   logic)   │  │  chat_log    │
└────────────┘  └──────────────┘
                       │
                       ▼
                ┌──────────────┐
                │ MEMORIES.md  │
                │ (user progress│
                │  summary)    │
                └──────────────┘

⸻
5. Agent Behavior

Core Loop
1. User sends a message (e.g., "Give me a grammar question" or "What does ~ものなら mean?")
    1. At the beginning of a chat session, greet and ask the user for what action he would like to take.
2. Agent interprets intent:
    - Question request → query DB for an unsolved question matching the section → present it
    - Answer submission → evaluate correctness, give feedback, record result
    - Follow-up question → provide in-depth explanation (grammar breakdown, example sentences, related patterns)
    - General chat → respond naturally as a tutor
3. After the user finishes with a question, the agent proactively suggests next actions:
    - "Would you like another grammar question?"
    - "Want to try a reading passage next?"
    - "You've been doing well on vocab — want to revisit some you missed earlier?"

Explanation Style
- English explanations
- In-depth when the user asks: grammar breakdowns, literal translations, example sentences, nuance notes, comparison with similar patterns
- Brief confirmation when the user answers correctly ("Correct! ~ものなら expresses a strong wish or hypothetical.")

Question Selection Logic
- Reading: Never repeat a passage unless the user explicitly requests it
- Grammar / Vocab: Track correctness. Re-serve questions the user got wrong after a delay (simple spaced repetition: wrong → retry after 5 other questions, wrong again → retry after 3)
- Prioritize unseen questions, then due-for-review questions
⸻
6. Data Models

questions table
CREATE TABLE questions (
  id            INTEGER PRIMARY KEY,
  section       TEXT NOT NULL,        -- 'grammar' | 'vocab' | 'reading'
  subsection    TEXT,                 -- e.g., 'kanji_reading', 'sentence_completion'
  passage       TEXT,                 -- reading passage (NULL for grammar/vocab)
  question_text TEXT NOT NULL,
  options       TEXT NOT NULL,        -- JSON array of answer choices
  correct_answer TEXT NOT NULL,
  explanation   TEXT,                 -- base explanation
  tags          TEXT,                 -- JSON array of tags (grammar points, vocab themes)
  difficulty    INTEGER DEFAULT 3     -- 1-5 scale
);


progress table
CREATE TABLE progress (
  id            INTEGER PRIMARY KEY,
  question_id   INTEGER NOT NULL REFERENCES questions(id),
  answered_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
  user_answer   TEXT NOT NULL,
  is_correct    BOOLEAN NOT NULL,
  attempts      INTEGER DEFAULT 1,
  next_review   DATETIME,            -- NULL if correct, scheduled if wrong
  UNIQUE(question_id, answered_at)
);


chat_history table
CREATE TABLE chat_history (
  id            INTEGER PRIMARY KEY,
  role          TEXT NOT NULL,        -- 'user' | 'assistant'
  content       TEXT NOT NULL,
  timestamp     DATETIME DEFAULT CURRENT_TIMESTAMP,
  question_id   INTEGER REFERENCES questions(id)  -- links message to active question
);


MEMORIES.md
A human-readable markdown file that the agent updates after each session or milestone. Serves as a persistent summary the agent can read on startup to understand the user's journey.

# User Progress — JLPT N1 Study

## Summary
- Started: 2026-01-31
- Grammar questions completed: 12/50
- Vocab questions completed: 8/40
- Reading passages completed: 2/10

## Strengths
- Strong on conditional grammar (~ば, ~たら, ~なら)
- Good kanji reading accuracy

## Weak Areas
- Struggles with ~ものを vs ~ものなら distinction
- Often confuses 概ね (おおむね) reading

## Recent Activity
- 2026-01-31: Completed 5 grammar questions (4/5 correct), 1 reading passage (3/4 correct)

## Notes
- User prefers grammar questions in batches of 5
- User asked to revisit N2 grammar point ~わけがない for comparison

⸻
7. UI Design

Layout
- Single-page app with a centered chat panel
- Clean, minimal design with a Japanese aesthetic
- Muted color palette: off-white background (#FAFAF7), dark charcoal text (#2D2D2D), accent in indigo/navy (#3D5A80)
- Subtle use of a serif or semi-serif font for Japanese text (Noto Serif JP)
- Sans-serif for UI/English text (Inter or system font)

Chat Panel
- Full-height scrollable chat area
- Messages styled as speech bubbles:
    - User: right-aligned, light accent background
    - Tutor: left-aligned, white with subtle border
- Question cards rendered inline as styled blocks:
    - Section badge (Grammar / Vocab / Reading)
    - Question text with furigana support where appropriate
    - Clickable answer options (A/B/C/D)
    - After answering: correct/incorrect highlight, explanation expandable

Header
- App title: "JLPT N1 Tutor"
- Small settings icon (gear) → opens modal for:
    - Gemini API key input (stored in localStorage)
    - Clear chat history
    - Reset progress

Sidebar (collapsible)
- Progress overview:
    - Questions solved per section (progress bars)
    - Accuracy percentage
    - Weak areas list
- Quick actions:
    - "Random Grammar Question"
    - "Random Vocab Question"
    - "New Reading Passage"
⸻
8. API Key Handling

- User enters Gemini API key in settings modal on first visit
- Key stored in localStorage (never sent to any server other than Gemini)
- Key sent with each request to /api/chat which proxies to Gemini
- If key is missing or invalid, the UI shows a setup prompt
⸻
9. Project Structure

JLPT-N1-Agent-Teacher/
├── src/
│   ├── app/
│   │   ├── layout.tsx            # root layout, fonts, global styles
│   │   ├── page.tsx              # main chat page
│   │   └── api/
│   │       ├── chat/route.ts     # chat endpoint (Gemini integration)
│   │       ├── questions/route.ts # question fetching
│   │       └── progress/route.ts  # progress read/write
│   ├── components/
│   │   ├── ChatPanel.tsx         # main chat interface
│   │   ├── MessageBubble.tsx     # individual message
│   │   ├── QuestionCard.tsx      # rendered question with options
│   │   ├── Sidebar.tsx           # progress sidebar
│   │   ├── SettingsModal.tsx     # API key & settings
│   │   └── Header.tsx
│   ├── lib/
│   │   ├── db.ts                 # SQLite connection & queries
│   │   ├── agent.ts              # Gemini agent logic & system prompt
│   │   ├── questions.ts          # question selection logic
│   │   ├── progress.ts           # progress tracking & spaced repetition
│   │   └── memories.ts           # MEMORIES.md read/write
│   ├── data/
│   │   └── seed.sql              # question bank seed data
│   └── types/
│       └── index.ts              # shared TypeScript types
├── MEMORIES.md                   # user progress file
├── jlpt-n1.db                    # SQLite database (gitignored)
├── tailwind.config.ts
├── next.config.js
├── package.json
└── tsconfig.json

⸻
10. Gemini System Prompt (Summary)

The agent receives a system prompt that establishes:
- Role: JLPT N1 tutor, patient and knowledgeable
- Instruction language: English
- Access to tools: fetch_question, record_answer, get_progress, update_memories
- Behavior: present questions clearly, evaluate answers, explain in depth when asked, proactively suggest next actions when the user is idle
- Context: current user progress injected from MEMORIES.md + recent chat history
⸻
11. Question Bank

The pre-built database will need to be populated with N1-level questions. Sources to consider:
  - (Preferred) japanesetest4you.com has scrape-able questions
- Manually curated from public JLPT prep materials
- Structured by section, tagged by grammar point / vocab theme
- Initial seed: ~50 grammar, ~50 vocab/kanji, ~10 reading passages
- Expandable over time by adding rows to the questions table
⸻
12. Future Considerations (Out of Scope for v1)

- Listening section support
- In depth progress tracking and insights
- Multiple user accounts
- Cloud deployment
- Export progress to PDF/CSV
- Mobile-responsive layout refinements
- Alternative LLM provider support
