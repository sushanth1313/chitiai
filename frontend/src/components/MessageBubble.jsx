import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check, RotateCcw, Globe, ExternalLink, ShieldCheck } from 'lucide-react';
import ChittiLogo from './ChittiLogo';
import { useTheme } from '../context/ThemeContext';
import { useChat } from '../context/ChatContext';
import { formatMessageTime } from '../utils/formatTime';

function CodeBlock({ inline, className, children, ...props }) {
  const { theme } = useTheme();
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || '');
  const codeString = String(children).replace(/\n$/, '');

  if (inline || !match) {
    return (
      <code
        className="px-1.5 py-0.5 rounded-md bg-indigo-100/70 dark:bg-indigo-500/20 text-[#4338CA] dark:text-indigo-200 text-[13px] font-mono"
        {...props}
      >
        {children}
      </code>
    );
  }

  const handleCopyCode = () => {
    navigator.clipboard.writeText(codeString);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-3 rounded-2xl overflow-hidden border border-indigo-100 dark:border-slate-700/80 shadow-sm">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#EFEDFF] dark:bg-[#1F223A] text-xs font-medium text-[#545175] dark:text-slate-300">
        <span className="uppercase tracking-wider text-[11px]">{match[1]}</span>
        <button
          onClick={handleCopyCode}
          className="flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-white/70 dark:hover:bg-slate-700/70 transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy code'}</span>
        </button>
      </div>
      <SyntaxHighlighter
        style={theme === 'dark' ? oneDark : oneLight}
        language={match[1]}
        PreTag="div"
        customStyle={{
          margin: 0,
          borderRadius: 0,
          fontSize: '13px',
          padding: '14px 16px',
        }}
        {...props}
      >
        {codeString}
      </SyntaxHighlighter>
    </div>
  );
}

export default function MessageBubble({ message, isLastAssistant, onRegenerate }) {
  const { addToast, isStreaming } = useChat();
  const [copied, setCopied] = useState(false);

  const isUser = message.role === 'user';
  const isGrounded = Boolean(message.metadata?.grounded);
  const sources = Array.isArray(message.metadata?.sources) ? message.metadata.sources : [];

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content || '');
    setCopied(true);
    addToast('Copied to clipboard', 'success');
    setTimeout(() => setCopied(false), 1800);
  };

  if (isUser) {
    return (
      <div className="flex justify-end mb-5">
        <div className="max-w-[82%] sm:max-w-[72%]">
          <div className="px-4 py-3 rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#6757F6] to-[#4E40E4] text-white text-sm leading-relaxed shadow-chitti-btn whitespace-pre-wrap break-words">
            {message.content}
          </div>
          <p className="text-[10px] text-[#8E8CA8] text-right mt-1 pr-1">
            {formatMessageTime(message.createdAt)}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 mb-6">
      <div className="mt-0.5">
        <ChittiLogo size={34} />
      </div>

      <div className="flex-1 min-w-0 max-w-[88%] sm:max-w-[82%]">
        <div className="px-4 py-3.5 rounded-2xl rounded-tl-sm bg-white/90 dark:bg-[#191B30]/95 backdrop-blur-md border border-white/90 dark:border-indigo-500/20 shadow-chitti-card text-sm text-[#1E1B39] dark:text-slate-100">
          {message.isStreaming && !message.content ? (
            <div className="flex items-center gap-2 py-1.5">
              {isGrounded ? (
                <>
                  <Globe className="w-3.5 h-3.5 text-[#5B4DF5] animate-spin" />
                  <span className="text-xs font-medium text-[#6B688A] dark:text-indigo-200/80">
                    Searching the web for up-to-date information...
                  </span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#5B4DF5] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-2 h-2 rounded-full bg-[#5B4DF5] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-[#5B4DF5] animate-bounce" />
                </>
              )}
            </div>
          ) : (
            <div className="chitti-markdown break-words">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code: CodeBlock,
                }}
              >
                {message.content}
              </ReactMarkdown>
              {message.isStreaming && (
                <span className="inline-block w-2 h-4 ml-1 align-middle bg-[#5B4DF5] animate-pulse rounded-sm" />
              )}
            </div>
          )}

          {/* Subtle Sources Section for Web-Grounded Responses */}
          {!message.isStreaming && sources.length > 0 && (
            <div className="mt-4 pt-3 border-t border-indigo-100/80 dark:border-indigo-500/20">
              <div className="flex items-center gap-1.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#6D6A8A] dark:text-slate-400">
                <Globe className="w-3.5 h-3.5 text-[#5B4DF5]" />
                <span>Sources</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sources.map((src, idx) => (
                  <a
                    key={`${src.url}-${idx}`}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={src.title}
                    className="group inline-flex items-center gap-1.5 max-w-[240px] px-2.5 py-1 rounded-full bg-[#F5F3FF] dark:bg-indigo-500/15 hover:bg-[#EDE9FE] dark:hover:bg-indigo-500/25 border border-indigo-100 dark:border-indigo-500/25 text-[11px] text-[#3730A3] dark:text-indigo-200 transition-colors"
                  >
                    {src.isOfficial && (
                      <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate font-medium">
                      {src.title || src.domain}
                    </span>
                    <ExternalLink className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Action buttons & timestamp */}
        {!message.isStreaming && message.content && (
          <div className="flex items-center gap-2 mt-1.5 pl-1">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[#7A7896] dark:text-slate-400 hover:text-[#5B4DF5] hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {isLastAssistant && !isStreaming && (
              <button
                onClick={onRegenerate}
                className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[#7A7896] dark:text-slate-400 hover:text-[#5B4DF5] hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Regenerate</span>
              </button>
            )}

            {isGrounded && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-[10px] font-medium text-[#5B4DF5] dark:text-indigo-300">
                <Globe className="w-2.5 h-2.5" />
                Web grounded
              </span>
            )}

            <span className="text-[10px] text-[#9A98B4] ml-auto">
              {formatMessageTime(message.createdAt)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
