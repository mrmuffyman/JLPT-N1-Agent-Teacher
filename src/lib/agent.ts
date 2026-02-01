import {
  GoogleGenerativeAI,
  SchemaType,
  type FunctionDeclaration,
  type Content,
} from "@google/generative-ai";
import { getNextQuestion } from "./questions";
import { recordAnswer, getProgressSummary, getWeakAreas } from "./progress";
import { readMemories, updateMemories } from "./memories";
import type { Section } from "@/types";

const SYSTEM_PROMPT = `You are a JLPT N1 tutor — patient, knowledgeable, and encouraging. You help users study for the JLPT N1 exam by presenting practice questions and explaining answers.

BEHAVIOR:
- At the start of a session, greet the user warmly and ask what they'd like to study (grammar, vocabulary, or reading comprehension).
- When the user requests a question, use the fetch_question tool to get one from the database.
- Present questions clearly. For reading passages, show the passage first, then the question and numbered options.
- Wait for the user to answer before revealing if they're correct.
- When the user submits an answer, use record_answer to log it. Give brief feedback ("Correct!" or "Not quite.") with a short explanation.
- If the user asks for a deeper explanation, provide in-depth grammar breakdowns, literal translations, example sentences, nuance notes, and comparisons with similar patterns.
- After a question is resolved, proactively suggest the next action (e.g., "Would you like another grammar question?" or "Want to try a reading passage?").
- You can use get_progress to check the user's progress and mention it when relevant.
- Periodically (every few questions), use update_memories to update the user's progress file with a summary.

LANGUAGE:
- Explanations in English.
- Questions and Japanese text should be presented as-is in Japanese.

CONTEXT:
The user's progress and study history is provided below. Use it to personalize your recommendations.
`;

const tools: FunctionDeclaration[] = [
  {
    name: "fetch_question",
    description:
      "Fetch the next practice question from the database for a given section. Returns a question object with id, question_text, options, passage (for reading), and other metadata. Do NOT reveal the correct_answer to the user.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        section: {
          type: SchemaType.STRING,
          description: "The section to fetch a question from: 'grammar', 'vocab', or 'reading'",
          format: "enum",
          enum: ["grammar", "vocab", "reading"],
        },
      },
      required: ["section"],
    },
  },
  {
    name: "record_answer",
    description:
      "Record the user's answer to a question. Call this after the user submits their answer.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        question_id: {
          type: SchemaType.NUMBER,
          description: "The ID of the question being answered",
        },
        user_answer: {
          type: SchemaType.STRING,
          description: "The user's answer (the option number they chose, e.g. '1', '2', '3', or '4')",
        },
        is_correct: {
          type: SchemaType.BOOLEAN,
          description: "Whether the user's answer is correct",
        },
      },
      required: ["question_id", "user_answer", "is_correct"],
    },
  },
  {
    name: "get_progress",
    description:
      "Get the user's progress summary across all sections, including accuracy and weak areas.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {},
    },
  },
  {
    name: "update_memories",
    description:
      "Update the user's MEMORIES.md progress file with a new summary. Call this periodically to keep the progress file current. Write a complete markdown document with sections for Summary, Strengths, Weak Areas, Recent Activity, and Notes.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        content: {
          type: SchemaType.STRING,
          description: "The full markdown content to write to MEMORIES.md",
        },
      },
      required: ["content"],
    },
  },
];

function executeTool(
  name: string,
  args: Record<string, unknown>
): unknown {
  switch (name) {
    case "fetch_question": {
      const section = args.section as Section;
      const question = getNextQuestion(section);
      if (!question) {
        return { error: `No more questions available for ${section}` };
      }
      return question;
    }
    case "record_answer": {
      const questionId = args.question_id as number;
      const userAnswer = args.user_answer as string;
      const isCorrect = args.is_correct as boolean;
      recordAnswer(questionId, userAnswer, isCorrect);
      return { success: true };
    }
    case "get_progress": {
      const summary = getProgressSummary();
      const weakAreas = getWeakAreas();
      return { summary, weakAreas };
    }
    case "update_memories": {
      const content = args.content as string;
      updateMemories(content);
      return { success: true };
    }
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

export interface ChatRequest {
  messages: { role: "user" | "model"; content: string }[];
  apiKey: string;
}

export async function chat(request: ChatRequest): Promise<string> {
  const genAI = new GoogleGenerativeAI(request.apiKey);

  const memories = readMemories();

  const model = genAI.getGenerativeModel({
    model: "gemini-2.0-flash",
    systemInstruction: SYSTEM_PROMPT + "\n\n--- USER PROGRESS ---\n" + memories,
    tools: [{ functionDeclarations: tools }],
  });

  // Convert messages to Gemini format
  const history: Content[] = request.messages.slice(0, -1).map((msg) => ({
    role: msg.role === "user" ? "user" : "model",
    parts: [{ text: msg.content }],
  }));

  const chatSession = model.startChat({ history });

  const lastMessage = request.messages[request.messages.length - 1];
  let response = await chatSession.sendMessage(lastMessage.content);

  // Handle tool calls in a loop
  let maxIterations = 10;
  while (maxIterations-- > 0) {
    const candidate = response.response.candidates?.[0];
    if (!candidate) break;

    const functionCalls = candidate.content.parts.filter(
      (part) => "functionCall" in part
    );

    if (functionCalls.length === 0) break;

    // Execute all function calls
    const functionResponses = functionCalls.map((part) => {
      const fc = part.functionCall!;
      const result = executeTool(fc.name, fc.args as Record<string, unknown>);
      return {
        functionResponse: {
          name: fc.name,
          response: result as object,
        },
      };
    });

    // Send function results back to the model
    response = await chatSession.sendMessage(functionResponses);
  }

  // Extract the final text response
  const text = response.response.text();
  return text;
}
