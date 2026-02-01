"use client";

import { useState } from "react";
import { useAppStore } from "@/lib/store";

export default function SettingsModal() {
  const settingsOpen = useAppStore((s) => s.settingsOpen);
  const toggleSettings = useAppStore((s) => s.toggleSettings);
  const apiKey = useAppStore((s) => s.apiKey);
  const setApiKey = useAppStore((s) => s.setApiKey);
  const setMessages = useAppStore((s) => s.setMessages);
  const setProgress = useAppStore((s) => s.setProgress);

  const [keyInput, setKeyInput] = useState(apiKey ?? "");
  const [showKey, setShowKey] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!settingsOpen) return null;

  const handleSave = () => {
    setApiKey(keyInput.trim() || null);
    toggleSettings();
  };

  const handleClearChat = async () => {
    setMessages([]);
    await fetch("/api/chat", { method: "DELETE" }).catch(() => {});
  };

  const handleResetProgress = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setProgress(null);
    setConfirmReset(false);
    await fetch("/api/progress", { method: "DELETE" }).catch(() => {});
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        onClick={toggleSettings}
      />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6">
        <h2 className="font-serif text-xl font-bold text-accent mb-5">Settings</h2>

        {/* API Key */}
        <div className="mb-5">
          <label className="block text-sm font-medium mb-1.5">
            Gemini API Key
          </label>
          <div className="flex gap-2">
            <input
              type={showKey ? "text" : "password"}
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Enter your Gemini API key"
              className="flex-1 rounded-lg border border-border bg-main px-3 py-2 text-sm focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/30"
            />
            <button
              onClick={() => setShowKey(!showKey)}
              className="px-3 py-2 text-xs rounded-lg border border-border hover:bg-accent-light transition-colors"
            >
              {showKey ? "Hide" : "Show"}
            </button>
          </div>
          <p className="text-xs text-text-main/40 mt-1.5">
            Get a key from{" "}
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

        {/* Actions */}
        <div className="flex flex-col gap-2 mb-6">
          <button
            onClick={handleClearChat}
            className="text-left text-sm px-3 py-2 rounded-lg border border-border hover:bg-accent-light transition-colors"
          >
            Clear Chat History
          </button>
          <button
            onClick={handleResetProgress}
            className={`text-left text-sm px-3 py-2 rounded-lg border transition-colors ${
              confirmReset
                ? "border-incorrect text-incorrect bg-incorrect/5 hover:bg-incorrect/10"
                : "border-border hover:bg-accent-light"
            }`}
          >
            {confirmReset ? "Click again to confirm reset" : "Reset All Progress"}
          </button>
        </div>

        {/* Buttons */}
        <div className="flex justify-end gap-2">
          <button
            onClick={toggleSettings}
            className="px-4 py-2 text-sm rounded-lg border border-border hover:bg-accent-light transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm rounded-lg bg-accent text-white hover:bg-accent/90 transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
