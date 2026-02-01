import fs from "fs";
import path from "path";

const MEMORIES_PATH = path.join(process.cwd(), "MEMORIES.md");

const DEFAULT_TEMPLATE = `# User Progress — JLPT N1 Study

## Summary
- Started: ${new Date().toISOString().split("T")[0]}
- Grammar questions completed: 0
- Vocab questions completed: 0
- Reading passages completed: 0

## Strengths
- (none yet)

## Weak Areas
- (none yet)

## Recent Activity
- (no activity yet)

## Notes
- (no notes yet)
`;

export function readMemories(): string {
  if (!fs.existsSync(MEMORIES_PATH)) {
    fs.writeFileSync(MEMORIES_PATH, DEFAULT_TEMPLATE, "utf-8");
    return DEFAULT_TEMPLATE;
  }
  return fs.readFileSync(MEMORIES_PATH, "utf-8");
}

export function updateMemories(content: string): void {
  fs.writeFileSync(MEMORIES_PATH, content, "utf-8");
}
