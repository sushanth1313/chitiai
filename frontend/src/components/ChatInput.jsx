import { useState, useRef } from 'react';
import { Paperclip, Mic, MicOff, Send, Square, ShieldCheck } from 'lucide-react';
import { useAutoResizeTextarea } from '../hooks/useAutoResizeTextarea';
import { useChat } from '../context/ChatContext';

export default function ChatInput({ value, onChange, onSend }) {
  const { isStreaming, stopGenerating, addToast } = useChat();
  const [isListening, setIsListening] = useState(false);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);

  useAutoResizeTextarea(textareaRef, value, 180);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && value.trim()) {
        onSend(value);
      }
    }
  };

  const handleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      addToast('Voice input is not supported in this browser.', 'info');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      onChange(value ? `${value} ${transcript}` : transcript);
    };
    recognition.onerror = () => {
      setIsListening(false);
      addToast('Could not capture voice input.', 'error');
    };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  return (
    <div className="px-4 sm:px-6 pb-4 pt-2 shrink-0">
      <div className="max-w-3xl mx-auto w-full">
        <div className="flex items-end gap-2 px-3.5 py-2.5 rounded-[24px] bg-white/95 dark:bg-[#191B30]/95 backdrop-blur-xl border border-[#ECE8FF] dark:border-indigo-500/25 shadow-chitti-input focus-within:border-[#6D5DF6]/60 transition-all">
          {/* Attachment scaffold for future PDF/RAG uploads */}
          <button
            type="button"
            onClick={() =>
              addToast('Document & PDF uploads will be enabled in the next release.', 'info')
            }
            title="Attach file (Coming soon)"
            className="p-2.5 rounded-xl text-[#6A678A] dark:text-slate-400 hover:text-[#5B4DF5] hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <Paperclip className="w-5 h-5" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask Chitti AI anything..."
            className="flex-1 resize-none bg-transparent py-2.5 px-1 text-sm text-[#1A1833] dark:text-white placeholder:text-[#9694B0] focus:outline-none max-h-[180px] leading-relaxed"
          />

          <div className="flex items-center gap-1.5 shrink-0 pb-0.5">
            <button
              type="button"
              onClick={handleVoiceInput}
              title={isListening ? 'Stop voice input' : 'Voice input'}
              className={`p-2.5 rounded-xl transition-colors ${
                isListening
                  ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 animate-pulse'
                  : 'text-[#6A678A] dark:text-slate-400 hover:text-[#5B4DF5] hover:bg-indigo-50 dark:hover:bg-slate-800'
              }`}
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>

            <div className="h-5 w-px bg-indigo-100 dark:bg-slate-700 mx-0.5" />

            {isStreaming ? (
              <button
                type="button"
                onClick={stopGenerating}
                title="Stop generating"
                className="w-10 h-10 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-md transition-all"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!value.trim()}
                onClick={() => onSend(value)}
                title="Send message"
                className="w-10 h-10 rounded-2xl bg-gradient-to-r from-[#6D5DF6] to-[#4A3CE0] hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center shadow-chitti-btn transition-all"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 mt-2.5 text-[11px] text-[#7F7D9B] dark:text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-[#7A72E8]" />
          <span>Your conversations are private and secure</span>
        </div>
      </div>
    </div>
  );
}
