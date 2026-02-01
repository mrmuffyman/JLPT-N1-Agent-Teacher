import { NextRequest, NextResponse } from "next/server";
import { recordAnswer, getProgressSummary, getWeakAreas, resetProgress } from "@/lib/progress";

export async function GET() {
  const summary = getProgressSummary();
  const weakAreas = getWeakAreas();
  return NextResponse.json({ summary, weakAreas });
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { questionId, userAnswer, isCorrect } = body;

  if (questionId == null || userAnswer == null || isCorrect == null) {
    return NextResponse.json(
      { error: "Missing required fields: questionId, userAnswer, isCorrect" },
      { status: 400 }
    );
  }

  recordAnswer(Number(questionId), String(userAnswer), Boolean(isCorrect));
  return NextResponse.json({ success: true });
}

export async function DELETE() {
  resetProgress();
  return NextResponse.json({ success: true });
}
