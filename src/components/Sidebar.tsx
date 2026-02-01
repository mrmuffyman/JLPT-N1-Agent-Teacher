"use client";

import { useEffect } from "react";
import { useAppStore } from "@/lib/store";

function ProgressBar({ label, value, max }: { label: string; value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="mb-3">
      <div className="flex justify-between text-xs mb-1">
        <span className="font-medium capitalize">{label}</span>
        <span className="text-text-main/50">
          {value}/{max}
        </span>
      </div>
      <div className="h-2 bg-border rounded-full overflow-hidden">
        <div
          className="h-full bg-accent rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function Sidebar() {
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const progress = useAppStore((s) => s.progress);
  const fetchProgress = useAppStore((s) => s.fetchProgress);
  const sendMessage = useAppStore((s) => s.sendMessage);
  const loading = useAppStore((s) => s.loading);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  const quickActions = [
    { label: "Grammar Question", message: "Give me a grammar question" },
    { label: "Vocab Question", message: "Give me a vocabulary question" },
    { label: "Reading Passage", message: "Give me a reading passage" },
  ];

  return (
    <aside
      className={`fixed left-0 top-0 h-full w-72 bg-white border-r border-border z-40 transform transition-transform duration-200 ${
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="p-5 pt-16 h-full overflow-y-auto">
        <h2 className="font-serif text-lg font-bold text-accent mb-4">Progress</h2>

        {progress ? (
          <>
            <ProgressBar
              label="Grammar"
              value={progress.summary.grammar.attempted}
              max={progress.summary.grammar.total}
            />
            <ProgressBar
              label="Vocabulary"
              value={progress.summary.vocab.attempted}
              max={progress.summary.vocab.total}
            />
            <ProgressBar
              label="Reading"
              value={progress.summary.reading.attempted}
              max={progress.summary.reading.total}
            />

            <div className="mt-5 mb-5">
              <h3 className="text-xs font-medium text-text-main/50 uppercase tracking-wider mb-2">
                Accuracy
              </h3>
              <div className="grid grid-cols-3 gap-2 text-center">
                {(["grammar", "vocab", "reading"] as const).map((s) => (
                  <div key={s} className="bg-main rounded-lg py-2 px-1">
                    <div className="text-lg font-bold text-accent">
                      {progress.summary[s].accuracy}%
                    </div>
                    <div className="text-[10px] text-text-main/50 capitalize">{s}</div>
                  </div>
                ))}
              </div>
            </div>

            {progress.weakAreas.length > 0 && (
              <div className="mb-5">
                <h3 className="text-xs font-medium text-text-main/50 uppercase tracking-wider mb-2">
                  Weak Areas
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {progress.weakAreas.slice(0, 8).map((area) => (
                    <span
                      key={area}
                      className="text-xs bg-incorrect/10 text-incorrect px-2 py-0.5 rounded-full"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-text-main/40">Loading progress...</p>
        )}

        <div className="mt-6">
          <h3 className="text-xs font-medium text-text-main/50 uppercase tracking-wider mb-3">
            Quick Actions
          </h3>
          <div className="flex flex-col gap-2">
            {quickActions.map((action) => (
              <button
                key={action.label}
                onClick={() => {
                  sendMessage(action.message);
                  // Auto-close sidebar on mobile
                  if (window.innerWidth < 1024 && sidebarOpen) {
                    useAppStore.getState().toggleSidebar();
                  }
                }}
                disabled={loading}
                className="text-left text-sm px-3 py-2 rounded-lg border border-border hover:bg-accent-light hover:border-accent/30 disabled:opacity-40 transition-colors"
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
