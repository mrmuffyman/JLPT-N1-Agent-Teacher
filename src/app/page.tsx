"use client";

import { useEffect } from "react";
import { useAppStore } from "@/lib/store";
import Header from "@/components/Header";
import ChatPanel from "@/components/ChatPanel";
import Sidebar from "@/components/Sidebar";
import SettingsModal from "@/components/SettingsModal";
import ApiKeyGate from "@/components/ApiKeyGate";

export default function Home() {
  const apiKey = useAppStore((s) => s.apiKey);
  const fetchHistory = useAppStore((s) => s.fetchHistory);
  const fetchProgress = useAppStore((s) => s.fetchProgress);
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);

  useEffect(() => {
    if (apiKey) {
      fetchHistory();
      fetchProgress();
    }
  }, [apiKey, fetchHistory, fetchProgress]);

  if (!apiKey) {
    return <ApiKeyGate />;
  }

  return (
    <div className="h-screen flex flex-col">
      <Header />

      <div className="flex-1 flex overflow-hidden relative">
        <Sidebar />

        {/* Sidebar overlay for mobile */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/20 z-30 lg:hidden"
            onClick={toggleSidebar}
          />
        )}

        {/* Main chat area */}
        <main className="flex-1 flex flex-col max-w-3xl mx-auto w-full">
          <ChatPanel />
        </main>
      </div>

      <SettingsModal />
    </div>
  );
}
