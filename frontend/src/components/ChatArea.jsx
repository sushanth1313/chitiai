import { useEffect, useRef } from 'react';
import MessageBubble from './MessageBubble';
import WelcomeScreen from './WelcomeScreen';
import { useChat } from '../context/ChatContext';

export default function ChatArea({ onSelectPrompt }) {
  const { messages, loadingMessages, regenerateLastResponse } = useChat();
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (loadingMessages) {
    return (
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 max-w-3xl mx-auto w-full space-y-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-2">
            <div className="h-12 w-2/3 ml-auto rounded-2xl bg-indigo-100/70 dark:bg-slate-800/70 animate-pulse" />
            <div className="h-24 w-4/5 rounded-2xl bg-white/70 dark:bg-slate-800/50 animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (messages.length === 0) {
    return <WelcomeScreen onSelectPrompt={onSelectPrompt} />;
  }

  const lastAssistantIndex = [...messages]
    .map((m) => m.role)
    .lastIndexOf('assistant');

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 pt-4 pb-6">
      <div className="max-w-3xl mx-auto w-full">
        {messages.map((msg, idx) => (
          <MessageBubble
            key={msg._id || idx}
            message={msg}
            isLastAssistant={idx === lastAssistantIndex}
            onRegenerate={regenerateLastResponse}
          />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
