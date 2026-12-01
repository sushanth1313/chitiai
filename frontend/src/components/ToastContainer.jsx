import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { useChat } from '../context/ChatContext';

export default function ToastContainer() {
  const { toasts } = useChat();
  if (!toasts.length) return null;

  return (
    <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white/95 dark:bg-[#1E2036]/95 backdrop-blur-md border border-indigo-100 dark:border-indigo-500/25 shadow-lg text-sm font-medium text-slate-800 dark:text-slate-100 animate-fade-in"
        >
          {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
          {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />}
          {toast.type === 'info' && <Info className="w-4 h-4 text-indigo-500 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
