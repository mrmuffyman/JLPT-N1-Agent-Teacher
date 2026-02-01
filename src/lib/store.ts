"use client";

import { create } from "zustand";
import type { ChatMessage, ProgressSummary } from "@/types";

interface AppState {
  messages: ChatMessage[];
  apiKey: string | null;
  progress: { summary: ProgressSummary; weakAreas: string[] } | null;
  sidebarOpen: boolean;
  settingsOpen: boolean;
  loading: boolean;
  historyLoaded: boolean;

  setApiKey: (key: string | null) => void;
  toggleSidebar: () => void;
  toggleSettings: () => void;
  setLoading: (loading: boolean) => void;
  setMessages: (messages: ChatMessage[]) => void;
  addMessage: (message: ChatMessage) => void;
  setProgress: (progress: { summary: ProgressSummary; weakAreas: string[] } | null) => void;

  sendMessage: (text: string) => Promise<void>;
  fetchHistory: () => Promise<void>;
  fetchProgress: () => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  messages: [],
  apiKey: typeof window !== "undefined" ? localStorage.getItem("gemini-api-key") : null,
  progress: null,
  sidebarOpen: false,
  settingsOpen: false,
  loading: false,
  historyLoaded: false,

  setApiKey: (key) => {
    if (key) {
      localStorage.setItem("gemini-api-key", key);
    } else {
      localStorage.removeItem("gemini-api-key");
    }
    set({ apiKey: key });
  },

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleSettings: () => set((s) => ({ settingsOpen: !s.settingsOpen })),
  setLoading: (loading) => set({ loading }),
  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((s) => ({ messages: [...s.messages, message] })),
  setProgress: (progress) => set({ progress }),

  sendMessage: async (text: string) => {
    const { apiKey } = get();
    if (!apiKey) return;

    const userMsg: ChatMessage = { role: "user", content: text };
    set((s) => ({ messages: [...s.messages, userMsg], loading: true }));

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, apiKey }),
      });

      const data = await res.json();

      if (!res.ok) {
        const errMsg: ChatMessage = {
          role: "assistant",
          content: `Error: ${data.error || "Something went wrong."}`,
        };
        set((s) => ({ messages: [...s.messages, errMsg], loading: false }));
        return;
      }

      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: data.response,
      };
      set((s) => ({ messages: [...s.messages, assistantMsg], loading: false }));

      // Refresh progress after each exchange
      get().fetchProgress();
    } catch {
      const errMsg: ChatMessage = {
        role: "assistant",
        content: "Error: Failed to connect to the server.",
      };
      set((s) => ({ messages: [...s.messages, errMsg], loading: false }));
    }
  },

  fetchHistory: async () => {
    try {
      const res = await fetch("/api/chat");
      const data = await res.json();
      set({ messages: data, historyLoaded: true });
    } catch {
      set({ historyLoaded: true });
    }
  },

  fetchProgress: async () => {
    try {
      const res = await fetch("/api/progress");
      const data = await res.json();
      set({ progress: data });
    } catch {
      // Ignore
    }
  },
}));
