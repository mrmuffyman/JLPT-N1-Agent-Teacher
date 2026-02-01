import { NextRequest, NextResponse } from "next/server";
import { getNextQuestion, getQuestionById, getQuestionCount } from "@/lib/questions";
import type { Section } from "@/types";

const VALID_SECTIONS: Section[] = ["grammar", "vocab", "reading"];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const id = searchParams.get("id");
  if (id) {
    const question = getQuestionById(Number(id));
    if (!question) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }
    return NextResponse.json(question);
  }

  const section = searchParams.get("section") as Section | null;
  if (section && VALID_SECTIONS.includes(section)) {
    const question = getNextQuestion(section);
    if (!question) {
      return NextResponse.json(
        { error: `No more questions available for ${section}` },
        { status: 404 }
      );
    }
    return NextResponse.json(question);
  }

  // No params: return question counts
  const counts = getQuestionCount();
  return NextResponse.json(counts);
}
