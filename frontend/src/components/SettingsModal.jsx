import { X, Sun, Moon, Sparkles } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useChat, AVAILABLE_MODELS } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';

export default function SettingsModal({ isOpen, onClose }) {
  const { theme, setTheme } = useTheme();
  const { selectedModel, setSelectedModel } = useChat();
  const { user } = useAuth();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#191B30] border border-indigo-100 dark:border-indigo-500/20 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-indigo-50 dark:border-slate-800">
          <h3 className="text-base font-bold text-[#1A1833] dark:text-white">Settings</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Account Info */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Account
            </label>
            <div className="mt-2 p-3 rounded-2xl bg-[#F6F4FF] dark:bg-[#1E2138] border border-indigo-100/70 dark:border-slate-700/60">
              <p className="text-sm font-semibold text-[#1A1833] dark:text-white">{user?.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
            </div>
          </div>

          {/* Appearance */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Appearance
            </label>
            <div className="grid grid-cols-2 gap-3 mt-2">
              <button
                onClick={() => setTheme('light')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  theme === 'light'
                    ? 'border-[#5B4DF5] bg-indigo-50 text-[#5B4DF5]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <Sun className="w-4 h-4" /> Light Mode
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                  theme === 'dark'
                    ? 'border-[#5B4DF5] bg-indigo-500/20 text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <Moon className="w-4 h-4" /> Dark Mode
              </button>
            </div>
          </div>

          {/* Default AI Model */}
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Default Gemini Model
            </label>
            <div className="mt-2 space-y-2">
              {AVAILABLE_MODELS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelectedModel(m.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                    selectedModel === m.id
                      ? 'border-[#5B4DF5] bg-indigo-50/70 dark:bg-indigo-500/15'
                      : 'border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-300'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-[#5B4DF5] shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-[#1A1833] dark:text-white">
                      {m.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
