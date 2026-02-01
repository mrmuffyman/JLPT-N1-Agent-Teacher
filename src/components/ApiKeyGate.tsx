"use client";

import { useState } from "react";
import { useAppStore } from "@/lib/store";

export default function ApiKeyGate() {
  const setApiKey = useAppStore((s) => s.setApiKey);
  const [input, setInput] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const key = input.trim();
    if (key) {
      setApiKey(key);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen px-4">
      <div className="w-full max-w-sm text-center">
        <h1 className="font-serif text-4xl font-bold text-accent mb-2">
          JLPT N1 Tutor
        </h1>
        <p className="text-text-main/50 mb-8">
          Your personal JLPT N1 study tutor
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="password"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Enter your Gemini API key"
              className="w-full rounded-xl border border-border bg-white px-4 py-3 text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30 placeholder:text-text-main/30"
            />
            <p className="text-xs text-text-main/40 mt-2">
              Get a free key from{" "}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent underline"
              >
                Google AI Studio
              </a>
            </p>
          </div>

          <button
            type="submit"
            disabled={!input.trim()}
            className="w-full py-3 rounded-xl bg-accent text-white font-medium hover:bg-accent/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Get Started
          </button>
        </form>
      </div>
    </div>
  );
}
