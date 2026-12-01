import { Code2, Lightbulb, PenLine, Rocket, ArrowRight } from 'lucide-react';
import ChittiLogo from './ChittiLogo';
import { useAuth } from '../context/AuthContext';

const SUGGESTION_CARDS = [
  {
    title: 'Generate code',
    subtitle: 'Write, debug or explain code',
    prompt: 'Write a clean React custom hook for debouncing search input with TypeScript types and an example.',
    icon: Code2,
    iconBg: 'bg-[#EDE9FE] dark:bg-indigo-500/20 text-[#5B4DF5] dark:text-indigo-300',
  },
  {
    title: 'Explain a concept',
    subtitle: 'Learn anything, simply',
    prompt: 'Explain how transformer attention mechanisms work in simple terms with an intuitive real-world analogy.',
    icon: Lightbulb,
    iconBg: 'bg-[#FEF3C7] dark:bg-amber-500/20 text-amber-500',
  },
  {
    title: 'Write something',
    subtitle: 'Emails, essays and more',
    prompt: 'Help me write a concise, persuasive cold email to a senior engineering manager for a software internship.',
    icon: PenLine,
    iconBg: 'bg-[#EDE9FE] dark:bg-violet-500/20 text-[#635BFF] dark:text-violet-300',
  },
  {
    title: 'Brainstorm ideas',
    subtitle: 'Get creative suggestions',
    prompt: 'Brainstorm 5 standout full-stack AI portfolio project ideas that solve real-world problems.',
    icon: Rocket,
    iconBg: 'bg-[#E0E7FF] dark:bg-blue-500/20 text-[#4F46E5] dark:text-blue-300',
  },
];

export default function WelcomeScreen({ onSelectPrompt }) {
  const { user } = useAuth();
  const firstName = user?.name?.trim()?.split(' ')[0] || 'there';

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-8 max-w-3xl mx-auto w-full">
      <ChittiLogo hero />

      <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-center text-[#191731] dark:text-white mb-2">
        Hello, <span className="text-[#5B4DF5]">{firstName}!</span>{' '}
        <span className="inline-block origin-bottom-right" role="img" aria-label="wave">
          👋
        </span>
      </h2>

      <p className="text-base sm:text-lg text-[#666482] dark:text-slate-300 text-center mb-9">
        What can I help you with today?
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-2xl">
        {SUGGESTION_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              onClick={() => onSelectPrompt(card.prompt)}
              className="group flex items-center justify-between gap-3 p-4 rounded-2xl bg-white/85 dark:bg-[#191B30]/90 backdrop-blur-md border border-white/90 dark:border-indigo-500/20 shadow-chitti-card hover:shadow-chitti-card-hover hover:-translate-y-0.5 transition-all text-left"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${card.iconBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1B1834] dark:text-white truncate">
                    {card.title}
                  </p>
                  <p className="text-xs text-[#797796] dark:text-slate-400 truncate mt-0.5">
                    {card.subtitle}
                  </p>
                </div>
              </div>

              <div className="w-8 h-8 rounded-full bg-[#F3F0FF] dark:bg-indigo-500/15 text-[#5B4DF5] dark:text-indigo-300 flex items-center justify-center shrink-0 group-hover:bg-[#5B4DF5] group-hover:text-white transition-colors">
                <ArrowRight className="w-4 h-4" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
