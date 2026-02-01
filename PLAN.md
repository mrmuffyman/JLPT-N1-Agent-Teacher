# Implementation Plan

Reference: DESIGN.md

---

## Phase 1: Project Scaffolding

### 1.1 Initialize Next.js
- Run `npx create-next-app@latest` with App Router, TypeScript, Tailwind CSS, ESLint
- Use `src/` directory structure

### 1.2 Install Dependencies
```
npm install better-sqlite3 @google/generative-ai zustand
npm install -D @types/better-sqlite3
```

### 1.3 Configure Tailwind Theme
- Extend `tailwind.config.ts` with project colors:
  - `bg-main: #FAFAF7` (off-white)
  - `text-main: #2D2D2D` (charcoal)
  - `accent: #3D5A80` (indigo/navy)
- Add Noto Serif JP (Google Font, for Japanese text) and Inter (for UI/English) in `layout.tsx`

### 1.4 Create Directory Structure
```
src/
├── app/
│   ├── api/chat/
│   ├── api/questions/
│   └── api/progress/
├── components/
├── lib/
├── data/
└── types/
```

### 1.5 Set up .gitignore
- Add `jlpt-n1.db` to `.gitignore`

**Deliverable**: App runs with `npm run dev`, shows default Next.js page with correct fonts and colors.

---

## Phase 2: Types & Database

### 2.1 Define TypeScript Types (`src/types/index.ts`)
```ts
Section: 'grammar' | 'vocab' | 'reading'
Question: { id, section, subsection, passage, question_text, options, correct_answer, explanation, tags, difficulty }
Progress: { id, question_id, answered_at, user_answer, is_correct, attempts, next_review }
ChatMessage: { id, role, content, timestamp, question_id }
```

### 2.2 Create DB Utility (`src/lib/db.ts`)
- Singleton SQLite connection via `better-sqlite3`
- `getDb()` function that:
  - Opens/creates `jlpt-n1.db` in project root
  - Runs schema creation (CREATE TABLE IF NOT EXISTS) on first call
  - Enables WAL mode for performance
- Export prepared statement helpers for common queries

### 2.3 Schema (tables as defined in DESIGN.md)
- `questions` — the question bank
- `progress` — per-answer records with spaced repetition scheduling
- `chat_history` — conversation log

**Deliverable**: Importing `getDb()` creates the database file with all tables.

---

## Phase 3: Question Bank

### 3.1 Investigate japanesetest4you.com
- Explore the site structure for N1 grammar, vocab, and reading sections
- Identify URL patterns and page structure
- Determine what's scrapable and in what format

### 3.2 Write Scraping Script (`scripts/scrape.ts`)
- Node script using `fetch` + a HTML parser (e.g., `cheerio`)
- Scrape N1 grammar questions (target: ~50)
- Scrape N1 vocab/kanji questions (target: ~50)
- Scrape N1 reading passages with questions (target: ~10)
- Output: JSON files per section in `src/data/`

### 3.3 Write Seed Script (`scripts/seed.ts`)
- Reads the JSON files from `src/data/`
- Inserts all questions into the `questions` table
- Idempotent (clears and re-seeds, or skips if already populated)
- Add `npm run seed` script to `package.json`

### 3.4 Validate Data
- Run seed, verify question counts per section
- Spot-check a few questions for correctness and formatting

**Deliverable**: Running `npm run seed` populates the DB with ~110 real N1 questions.

---

## Phase 4: Backend Logic

### 4.1 Question Selection (`src/lib/questions.ts`)
- `getNextQuestion(section: Section): Question | null`
  - Priority 1: Questions due for review (`next_review <= now`)
  - Priority 2: Unseen questions (no entry in progress)
  - For reading: exclude any passage the user has already seen (by passage text or a passage_id grouping)
- `getQuestionById(id: number): Question`
- `getQuestionsBySection(section: Section): Question[]`

### 4.2 Progress Tracking (`src/lib/progress.ts`)
- `recordAnswer(questionId, userAnswer, isCorrect): void`
  - Insert into progress table
  - If wrong: set `next_review` = now + 5 questions worth of gap (tracked by count, not time)
  - If wrong again on review: set `next_review` = now + 3
  - If correct: set `next_review` = NULL (done)
- `getProgressSummary(): { grammar: {total, correct, attempted}, vocab: {...}, reading: {...} }`
- `getWeakAreas(): string[]` — tags/grammar points with low accuracy

### 4.3 MEMORIES.md (`src/lib/memories.ts`)
- `readMemories(): string` — read MEMORIES.md contents (return empty template if file doesn't exist)
- `updateMemories(summary: string): void` — overwrite MEMORIES.md with new content
- The Gemini agent will generate the updated content based on session activity; this module just handles file I/O

### 4.4 Chat History (`src/lib/db.ts` or separate)
- `saveChatMessage(role, content, questionId?): void`
- `getRecentChatHistory(limit: number): ChatMessage[]`

**Deliverable**: All backend logic importable and testable in isolation.

---

## Phase 5: Gemini Agent

### 5.1 System Prompt (`src/lib/agent.ts`)
Write the system prompt that establishes:
- Role: "You are a JLPT N1 tutor. Patient, knowledgeable, encouraging."
- At session start: greet the user and ask what they'd like to study
- Language: English for explanations
- When presenting questions: show the question clearly, wait for user answer
- When evaluating: confirm correct/incorrect, give brief explanation. If user asks for more detail, go in depth (grammar breakdown, example sentences, literal translations, comparisons)
- After a question is resolved: proactively suggest next action
- Inject current MEMORIES.md content as context
- Inject recent chat history for continuity

### 5.2 Tool Definitions
Define tools the Gemini agent can call:
- `fetch_question(section: string)` — returns next question for the given section
- `record_answer(question_id: number, user_answer: string, is_correct: boolean)` — logs the result
- `get_progress()` — returns progress summary
- `update_memories(content: string)` — writes updated MEMORIES.md

### 5.3 Agent Orchestration
- `chat(messages: ChatMessage[], apiKey: string): AsyncGenerator<string>`
- Send conversation to Gemini with tools
- Handle tool calls in a loop: execute the tool, feed result back to Gemini, continue until Gemini produces a text response
- Stream the final response back

**Deliverable**: Agent can have a multi-turn conversation, pull questions from DB, and track answers.

---

## Phase 6: API Routes

### 6.1 Chat Endpoint (`src/app/api/chat/route.ts`)
- POST: accepts `{ messages: ChatMessage[], apiKey: string }`
- Calls agent orchestration
- Streams response back using Next.js streaming (ReadableStream)
- Saves user message and assistant response to chat_history

### 6.2 Questions Endpoint (`src/app/api/questions/route.ts`)
- GET `?section=grammar` — returns next question for section
- GET `?id=5` — returns specific question by ID

### 6.3 Progress Endpoint (`src/app/api/progress/route.ts`)
- GET — returns progress summary
- POST — records an answer `{ questionId, userAnswer, isCorrect }`

**Deliverable**: All endpoints callable via curl/Postman.

---

## Phase 7: Frontend UI

### 7.1 State Management (`src/lib/store.ts`)
- Zustand store with:
  - `messages: ChatMessage[]`
  - `apiKey: string | null`
  - `progress: ProgressSummary | null`
  - `sidebarOpen: boolean`
  - `settingsOpen: boolean`
  - Actions: `sendMessage`, `setApiKey`, `fetchProgress`, `toggleSidebar`, `toggleSettings`

### 7.2 Layout (`src/app/layout.tsx`)
- Google Fonts: Noto Serif JP + Inter
- Global styles: bg-main, text-main
- Full-height layout

### 7.3 Header (`src/components/Header.tsx`)
- App title: "JLPT N1 Tutor" (Noto Serif JP)
- Settings gear icon → opens SettingsModal
- Sidebar toggle button (hamburger or panel icon)

### 7.4 Chat Panel (`src/components/ChatPanel.tsx`)
- Scrollable message area (auto-scroll to bottom on new messages)
- Input bar at bottom: text input + send button
- On send: POST to /api/chat, stream response, append to messages

### 7.5 Message Bubble (`src/components/MessageBubble.tsx`)
- User messages: right-aligned, accent-tinted background
- Tutor messages: left-aligned, white with subtle border
- Detect if message contains a question (from agent tool call) → render QuestionCard instead

### 7.6 Question Card (`src/components/QuestionCard.tsx`)
- Section badge (colored tag: Grammar / Vocab / Reading)
- Question text (with Japanese text in Noto Serif JP)
- Clickable option buttons (A/B/C/D)
- On click: send answer as user message, disable options
- After answer: highlight correct (green) / incorrect (red)
- Expandable explanation section

### 7.7 Settings Modal (`src/components/SettingsModal.tsx`)
- API key input field (password type, with show/hide toggle)
- Save to localStorage
- "Clear Chat History" button
- "Reset Progress" button (with confirmation)

### 7.8 Sidebar (`src/components/Sidebar.tsx`)
- Collapsible panel (left side)
- Progress bars per section (grammar, vocab, reading)
- Accuracy percentage per section
- Weak areas list
- Quick action buttons: "Grammar Question", "Vocab Question", "Reading Passage"
- Clicking quick action sends a message to the chat

### 7.9 API Key Gate
- If no API key in localStorage, show a welcome/setup screen instead of the chat
- Prompt: "Enter your Gemini API key to get started"
- Link to Google AI Studio for key generation

**Deliverable**: Fully functional UI that can chat with the agent, display questions, and show progress.

---

## Phase 8: Integration & Polish

### 8.1 End-to-End Wiring
- Verify full flow: open app → enter API key → get greeting → request question → answer → get feedback → see progress update
- Verify MEMORIES.md gets created and updated after activity

### 8.2 Error Handling
- Invalid/missing API key: clear error message in UI
- Gemini API errors: display friendly message, allow retry
- Empty question bank: message saying no more questions available
- DB errors: graceful fallback

### 8.3 Initial State
- Create starter MEMORIES.md template on first run
- Initialize chat with agent greeting message

### 8.4 Streaming UX
- Show typing indicator while agent is responding
- Stream tokens as they arrive for responsive feel

### 8.5 Visual Polish
- Responsive spacing and sizing
- Hover/focus states on interactive elements
- Smooth sidebar toggle animation
- Loading states for progress data

**Deliverable**: Complete, polished v1 of the JLPT N1 Agent Teacher.
