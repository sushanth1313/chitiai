import { useState, useEffect, useRef } from 'react';
import {
  Search,
  Sparkles,
  MessageCircle,
  History,
  Pencil,
  Trash2,
  Check,
  X,
  Crown,
  ChevronRight,
  ChevronDown,
  Settings,
  Moon,
  Sun,
  LogOut,
  PanelLeftClose,
} from 'lucide-react';
import ChittiLogo from './ChittiLogo';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { useTheme } from '../context/ThemeContext';
import { formatRelativeTime } from '../utils/formatTime';

export default function Sidebar({
  isOpen,
  onCloseMobile,
  isCollapsed,
  onToggleCollapse,
  onOpenSettings,
}) {
  const { user, logout } = useAuth();
  const {
    chats,
    activeChatId,
    loadingChats,
    fetchChats,
    selectChat,
    startNewChat,
    renameChat,
    deleteChat,
    addToast,
  } = useChat();
  const { theme, toggleTheme } = useTheme();

  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const searchRef = useRef(null);

  // Ctrl+K shortcut to focus search
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Debounced server-side search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchChats(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, fetchChats]);

  const handleStartEdit = (e, chat) => {
    e.stopPropagation();
    setEditingId(chat._id);
    setEditTitle(chat.title);
  };

  const handleSaveEdit = async (e, chatId) => {
    e.stopPropagation();
    await renameChat(chatId, editTitle);
    setEditingId(null);
  };

  const handleDelete = async (e, chatId) => {
    e.stopPropagation();
    await deleteChat(chatId);
  };

  const userInitial = user?.name?.trim()?.[0]?.toUpperCase() || 'U';

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-900/30 backdrop-blur-sm z-30 lg:hidden"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 flex flex-col transition-all duration-300 ease-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          ${isCollapsed ? 'lg:w-0 lg:overflow-hidden lg:p-0 lg:border-0' : 'w-[285px] p-3'}
        `}
      >
        <div className="flex flex-col h-full rounded-[26px] bg-white/85 dark:bg-[#17192C]/90 backdrop-blur-xl border border-white/80 dark:border-indigo-500/15 shadow-[0_8px_32px_rgba(91,77,245,0.08)] overflow-hidden">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-4 pt-4 pb-3">
            <div
              onClick={() => {
                startNewChat();
                onCloseMobile();
              }}
              className="flex items-center gap-3 cursor-pointer"
            >
              <ChittiLogo size={40} />
              <div>
                <h1 className="text-[18px] font-bold tracking-tight leading-tight text-[#1A1833] dark:text-white">
                  Chitti <span className="text-[#5B4DF5]">AI</span>
                </h1>
                <p className="text-[11px] font-medium text-[#7C7B96] dark:text-slate-400">
                  Think. Chat. Create.
                </p>
              </div>
            </div>
            <button
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          {/* New Chat Button */}
          <div className="px-4 pb-3">
            <button
              onClick={() => {
                startNewChat();
                onCloseMobile();
              }}
              className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-[#6E5EF7] via-[#5B4DF5] to-[#4A3CE0] hover:brightness-105 active:scale-[0.99] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-chitti-btn transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>New Chat</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="px-4 pb-3">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F5F4FB] dark:bg-[#1E2138] border border-[#E8E5F8] dark:border-indigo-500/15 focus-within:border-indigo-400 transition-colors">
              <Search className="w-4 h-4 text-[#8583A0] shrink-0" />
              <input
                ref={searchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats..."
                className="w-full bg-transparent text-xs text-slate-700 dark:text-slate-200 placeholder:text-[#8E8CA8] focus:outline-none"
              />
              <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-medium rounded-md bg-white dark:bg-[#2A2D4A] text-[#7D7B99] dark:text-slate-400 border border-[#E5E2F5] dark:border-slate-700 shrink-0">
                Ctrl + K
              </span>
            </div>
          </div>

          {/* Recent Conversations Header */}
          <div className="flex items-center justify-between px-4 pt-1 pb-2">
            <span className="text-xs font-semibold text-[#3C395A] dark:text-slate-300">
              Recent Conversations
            </span>
            <History className="w-3.5 h-3.5 text-[#7C7A96]" />
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto px-2.5 space-y-1">
            {loadingChats ? (
              <div className="space-y-2 px-2 py-2">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-9 rounded-xl bg-indigo-50/70 dark:bg-slate-800/60 animate-pulse"
                  />
                ))}
              </div>
            ) : chats.length === 0 ? (
              <div className="px-3 py-8 text-center">
                <p className="text-xs text-[#8886A3] dark:text-slate-400">
                  {searchQuery ? 'No matching chats found.' : 'Start a new conversation to see your history here.'}
                </p>
              </div>
            ) : (
              chats.map((chat) => {
                const isActive = chat._id === activeChatId;
                const isEditing = editingId === chat._id;

                return (
                  <div
                    key={chat._id}
                    onClick={() => {
                      if (!isEditing) {
                        selectChat(chat._id);
                        onCloseMobile();
                      }
                    }}
                    className={`group relative flex items-center gap-2.5 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                      isActive
                        ? 'bg-[#EDE9FE]/90 dark:bg-indigo-500/20 text-[#2E2763] dark:text-white font-medium'
                        : 'text-[#4B4869] dark:text-slate-300 hover:bg-[#F5F3FF] dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {/* Left active vertical indicator */}
                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[#5B4DF5]" />
                    )}

                    <MessageCircle
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#5B4DF5]' : 'text-[#8C8AA6]'
                      }`}
                    />

                    {isEditing ? (
                      <div
                        className="flex items-center gap-1 flex-1 min-w-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          autoFocus
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveEdit(e, chat._id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="w-full text-xs bg-white dark:bg-slate-900 px-2 py-1 rounded-md border border-indigo-300 focus:outline-none"
                        />
                        <button
                          onClick={(e) => handleSaveEdit(e, chat._id)}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(null);
                          }}
                          className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="flex-1 truncate text-[13px]">{chat.title}</span>
                        <span className="text-[10px] text-[#9A98B4] shrink-0 group-hover:hidden">
                          {formatRelativeTime(chat.updatedAt)}
                        </span>
                        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                          <button
                            onClick={(e) => handleStartEdit(e, chat)}
                            title="Rename"
                            className="p-1 rounded-md text-slate-500 hover:text-indigo-600 hover:bg-white/80 dark:hover:bg-slate-700"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => handleDelete(e, chat._id)}
                            title="Delete"
                            className="p-1 rounded-md text-slate-500 hover:text-rose-600 hover:bg-white/80 dark:hover:bg-slate-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Upgrade to Pro Card (Matches Reference Aesthetic) */}
          <div className="px-3 pt-2">
            <button
              onClick={() =>
                addToast('Chitti AI Pro with PDF RAG & Voice is coming soon!', 'info')
              }
              className="w-full flex items-center justify-between p-3 rounded-2xl bg-gradient-to-r from-[#EFEAFF] via-[#E5DEFF] to-[#DAD4FF] dark:from-indigo-950/80 dark:to-violet-950/70 border border-indigo-200/60 dark:border-indigo-500/20 hover:brightness-[0.98] transition-all text-left"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-white/80 dark:bg-indigo-900/60 flex items-center justify-center shadow-sm">
                  <Crown className="w-4 h-4 text-amber-500" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#231F47] dark:text-white">
                    Upgrade to Pro
                  </p>
                  <p className="text-[10px] text-[#6B688A] dark:text-indigo-200/70">
                    Unlock the full potential
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#5B4DF5]" />
            </button>
          </div>

          {/* User Profile & Footer Controls */}
          <div className="p-3 mt-1 border-t border-indigo-100/70 dark:border-indigo-500/15">
            <div className="relative">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[#F5F3FF] dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#6D5DF6] to-[#4A3CE0] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {userInitial}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-xs font-semibold text-[#1A1833] dark:text-white truncate">
                    {user?.name || 'User'}
                  </p>
                  <p className="text-[11px] text-[#7D7B99] dark:text-slate-400 truncate">
                    {user?.email || ''}
                  </p>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {profileOpen && (
                <div className="absolute bottom-full left-0 right-0 mb-2 p-1.5 rounded-xl bg-white dark:bg-[#1E2138] border border-indigo-100 dark:border-indigo-500/20 shadow-lg z-50">
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      onOpenSettings();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-lg"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Settings
                  </button>
                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Log out
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-1.5 pt-2 px-1">
              <button
                onClick={onOpenSettings}
                title="Settings"
                className="p-1.5 rounded-lg text-[#6E6C8A] dark:text-slate-400 hover:text-[#5B4DF5] hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                onClick={toggleTheme}
                title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
                className="p-1.5 rounded-lg text-[#6E6C8A] dark:text-slate-400 hover:text-[#5B4DF5] hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
