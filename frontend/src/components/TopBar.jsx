import { useState } from 'react';
import {
  Menu,
  PanelLeftOpen,
  Sparkles,
  ChevronDown,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
  Check,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useChat, AVAILABLE_MODELS } from '../context/ChatContext';

export default function TopBar({ onOpenMobileSidebar, isSidebarCollapsed, onExpandSidebar }) {
  const { theme, toggleTheme } = useTheme();
  const { selectedModel, setSelectedModel } = useChat();
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeModelObj =
    AVAILABLE_MODELS.find((m) => m.id === selectedModel) || AVAILABLE_MODELS[0];

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <header className="flex items-center justify-between px-4 sm:px-6 pt-4 pb-2 shrink-0 z-20">
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-2 rounded-xl bg-white/80 dark:bg-[#1A1C30]/80 border border-white dark:border-indigo-500/20 text-slate-700 dark:text-slate-200 shadow-sm"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {isSidebarCollapsed && (
          <button
            onClick={onExpandSidebar}
            title="Expand sidebar"
            className="hidden lg:flex p-2 rounded-xl bg-white/80 dark:bg-[#1A1C30]/80 border border-white dark:border-indigo-500/20 text-slate-600 dark:text-slate-200 hover:text-indigo-600 shadow-sm transition-colors"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Right floating controls matching reference image */}
      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            onClick={() => setModelMenuOpen((v) => !v)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/85 dark:bg-[#1B1D33]/90 backdrop-blur-md border border-white/90 dark:border-indigo-500/20 shadow-sm text-xs font-medium text-[#2A274A] dark:text-slate-100 hover:bg-white transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#5B4DF5]" />
            <span>Model: {activeModelObj.label}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {modelMenuOpen && (
            <>
              <div
                onClick={() => setModelMenuOpen(false)}
                className="fixed inset-0 z-20"
              />
              <div className="absolute right-0 mt-2 w-64 p-1.5 rounded-2xl bg-white dark:bg-[#1D2036] border border-indigo-100 dark:border-indigo-500/25 shadow-xl z-30">
                {AVAILABLE_MODELS.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setSelectedModel(m.id);
                      setModelMenuOpen(false);
                    }}
                    className={`w-full flex items-start justify-between gap-2 p-2.5 rounded-xl text-left transition-colors ${
                      selectedModel === m.id
                        ? 'bg-indigo-50 dark:bg-indigo-500/20'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-white">
                        {m.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {m.desc}
                      </p>
                    </div>
                    {selectedModel === m.id && (
                      <Check className="w-4 h-4 text-[#5B4DF5] shrink-0 mt-0.5" />
                    )}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="h-5 w-px bg-indigo-200/70 dark:bg-slate-700 mx-0.5" />

        <button
          onClick={toggleTheme}
          title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          className="p-2 rounded-full bg-white/80 dark:bg-[#1B1D33]/90 border border-white/90 dark:border-indigo-500/20 text-[#4C4968] dark:text-slate-200 hover:text-[#5B4DF5] shadow-sm transition-colors"
        >
          {theme === 'light' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          className="hidden sm:flex p-2 rounded-full bg-white/80 dark:bg-[#1B1D33]/90 border border-white/90 dark:border-indigo-500/20 text-[#4C4968] dark:text-slate-200 hover:text-[#5B4DF5] shadow-sm transition-colors"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
