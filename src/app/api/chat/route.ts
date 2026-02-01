import { NextRequest, NextResponse } from "next/server";
import { chat } from "@/lib/agent";
import { saveChatMessage, getRecentChatHistory } from "@/lib/chat";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { message, apiKey } = body;

  if (!apiKey) {
    return NextResponse.json(
      { error: "API key is required" },
      { status: 401 }
    );
  }

  if (!message) {
    return NextResponse.json(
      { error: "Message is required" },
      { status: 400 }
    );
  }

  // Save user message
  saveChatMessage("user", message);

  // Build conversation history from DB
  const history = getRecentChatHistory(40);
  const messages = history.map((msg) => ({
    role: msg.role === "user" ? ("user" as const) : ("model" as const),
    content: msg.content,
  }));

  // Add the current message if not already the last one
  if (messages.length === 0 || messages[messages.length - 1].content !== message) {
    messages.push({ role: "user", content: message });
  }

  try {
    const response = await chat({ messages, apiKey });

    // Save assistant response
    saveChatMessage("assistant", response);

    return NextResponse.json({ response });
  } catch (error: unknown) {
    const errMsg =
      error instanceof Error ? error.message : "Unknown error occurred";

    // Check for common Gemini API errors
    if (errMsg.includes("API_KEY_INVALID") || errMsg.includes("401")) {
      return NextResponse.json(
        { error: "Invalid Gemini API key. Please check your key in settings." },
        { status: 401 }
      );
    }

    console.error("Chat error:", error);
    return NextResponse.json(
      { error: `Failed to get response: ${errMsg}` },
      { status: 500 }
    );
  }
}

export async function GET() {
  const history = getRecentChatHistory(50);
  return NextResponse.json(history);
}

export async function DELETE() {
  const { clearChatHistory } = await import("@/lib/chat");
  clearChatHistory();
  return NextResponse.json({ success: true });
}
