import { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { chatAPI, streamAIResponse } from '../services/api';
import { useAuth } from './AuthContext';

const ChatContext = createContext(null);

export const AVAILABLE_MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini Flash', desc: 'Fast & intelligent everyday assistant' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini Flash Lite', desc: 'Lightweight low-latency & web search' },
  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash', desc: 'Next-gen reasoning & coding' },
  { id: 'qwen/qwen3.8-27b', label: 'Groq (Qwen 3.8 27B)', desc: 'Fast open-weights model via Groq' },
];

export function ChatProvider({ children }) {
  const { user } = useAuth();
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [selectedModel, setSelectedModel] = useState('gemini-2.5-flash');
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [toasts, setToasts] = useState([]);

  const abortControllerRef = useRef(null);

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const fetchChats = useCallback(
    async (search = '') => {
      if (!user) return;
      setLoadingChats(true);
      try {
        const data = await chatAPI.list(search);
        setChats(data.chats || []);
      } catch (err) {
        addToast(err.message || 'Failed to load conversations', 'error');
      } finally {
        setLoadingChats(false);
      }
    },
    [user, addToast]
  );

  useEffect(() => {
    if (user) {
      fetchChats();
    } else {
      setChats([]);
      setActiveChatId(null);
      setMessages([]);
    }
  }, [user, fetchChats]);

  const selectChat = useCallback(
    async (chatId) => {
      if (!chatId) {
        setActiveChatId(null);
        setMessages([]);
        return;
      }
      if (isStreaming) {
        abortControllerRef.current?.abort();
        setIsStreaming(false);
      }
      setActiveChatId(chatId);
      setLoadingMessages(true);
      try {
        const data = await chatAPI.get(chatId);
        setMessages(data.chat?.messages || []);
        if (data.chat?.model) setSelectedModel(data.chat.model);
      } catch (err) {
        addToast(err.message || 'Failed to open conversation', 'error');
      } finally {
        setLoadingMessages(false);
      }
    },
    [isStreaming, addToast]
  );

  const startNewChat = useCallback(() => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    setActiveChatId(null);
    setMessages([]);
  }, [isStreaming]);

  const renameChat = useCallback(
    async (chatId, newTitle) => {
      if (!newTitle.trim()) return;
      try {
        const data = await chatAPI.update(chatId, { title: newTitle.trim() });
        setChats((prev) =>
          prev.map((c) => (c._id === chatId ? { ...c, title: data.chat.title } : c))
        );
        addToast('Conversation renamed', 'success');
      } catch (err) {
        addToast(err.message || 'Could not rename chat', 'error');
      }
    },
    [addToast]
  );

  const deleteChat = useCallback(
    async (chatId) => {
      try {
        await chatAPI.delete(chatId);
        setChats((prev) => prev.filter((c) => c._id !== chatId));
        if (activeChatId === chatId) {
          setActiveChatId(null);
          setMessages([]);
        }
        addToast('Conversation deleted', 'success');
      } catch (err) {
        addToast(err.message || 'Could not delete chat', 'error');
      }
    },
    [activeChatId, addToast]
  );

  const stopGenerating = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
      addToast('Response generation stopped', 'info');
    }
  }, [addToast]);

  const sendMessage = useCallback(
    async (text, { regenerate = false } = {}) => {
      if (isStreaming) return;
      const trimmed = text?.trim();
      if (!regenerate && !trimmed) return;

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      const tempAssistantId = `temp-ai-${Date.now()}`;

      if (regenerate) {
        setMessages((prev) => {
          const copy = [...prev];
          if (copy.length > 0 && copy[copy.length - 1].role === 'assistant') {
            copy.pop();
          }
          return [
            ...copy,
            {
              _id: tempAssistantId,
              role: 'assistant',
              content: '',
              createdAt: new Date().toISOString(),
              isStreaming: true,
            },
          ];
        });
      } else {
        const tempUserMsg = {
          _id: `temp-user-${Date.now()}`,
          role: 'user',
          content: trimmed,
          createdAt: new Date().toISOString(),
        };
        const tempAiMsg = {
          _id: tempAssistantId,
          role: 'assistant',
          content: '',
          createdAt: new Date().toISOString(),
          isStreaming: true,
        };
        setMessages((prev) => [...prev, tempUserMsg, tempAiMsg]);
      }

      let resolvedChatId = activeChatId;

      try {
        await streamAIResponse({
          conversationId: activeChatId,
          message: trimmed,
          model: selectedModel,
          regenerate,
          signal: controller.signal,
          onMeta: (meta) => {
            if (meta.grounded) {
              setMessages((prev) =>
                prev.map((m) =>
                  m._id === tempAssistantId
                    ? { ...m, metadata: { ...(m.metadata || {}), grounded: true } }
                    : m
                )
              );
            }
            if (meta.conversationId && !resolvedChatId) {
              resolvedChatId = meta.conversationId;
              setActiveChatId(meta.conversationId);
              setChats((prev) => {
                const exists = prev.some((c) => c._id === meta.conversationId);
                if (exists) return prev;
                return [
                  {
                    _id: meta.conversationId,
                    title: meta.title || 'New Conversation',
                    model: meta.model || selectedModel,
                    updatedAt: new Date().toISOString(),
                  },
                  ...prev,
                ];
              });
            }
          },
          onChunk: ({ text: delta }) => {
            setMessages((prev) =>
              prev.map((m) =>
                m._id === tempAssistantId ? { ...m, content: m.content + delta } : m
              )
            );
          },
          onDone: (doneData) => {
            setMessages((prev) =>
              prev.map((m) =>
                m._id === tempAssistantId
                  ? {
                      ...(doneData.message || m),
                      content: doneData.message?.content || m.content,
                      isStreaming: false,
                    }
                  : m
              )
            );
            if (doneData.conversationId) {
              setChats((prev) => {
                const updated = prev.map((c) =>
                  c._id === doneData.conversationId
                    ? {
                        ...c,
                        title: doneData.title || c.title,
                        updatedAt: new Date().toISOString(),
                      }
                    : c
                );
                // Move active chat to top
                const target = updated.find((c) => c._id === doneData.conversationId);
                const rest = updated.filter((c) => c._id !== doneData.conversationId);
                return target ? [target, ...rest] : updated;
              });
            }
          },
          onError: (errPayload) => {
            addToast(errPayload.message || 'AI generation error', 'error');
            setMessages((prev) =>
              prev.map((m) =>
                m._id === tempAssistantId
                  ? {
                      ...m,
                      content:
                        m.content ||
                        `Sorry, I encountered an error: ${errPayload.message || 'Please try again.'}`,
                      isStreaming: false,
                      isError: true,
                    }
                  : m
              )
            );
          },
        });
      } catch (err) {
        if (err.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) =>
              m._id === tempAssistantId ? { ...m, isStreaming: false } : m
            )
          );
        } else {
          addToast(err.message || 'Network error occurred', 'error');
          setMessages((prev) =>
            prev.map((m) =>
              m._id === tempAssistantId
                ? {
                    ...m,
                    content:
                      m.content ||
                      'Unable to reach Chitti AI backend. Please verify your server and API key.',
                    isStreaming: false,
                    isError: true,
                  }
                : m
            )
          );
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [activeChatId, isStreaming, selectedModel, addToast]
  );

  const regenerateLastResponse = useCallback(() => {
    if (!activeChatId || isStreaming) return;
    sendMessage('', { regenerate: true });
  }, [activeChatId, isStreaming, sendMessage]);

  return (
    <ChatContext.Provider
      value={{
        chats,
        activeChatId,
        messages,
        selectedModel,
        setSelectedModel,
        loadingChats,
        loadingMessages,
        isStreaming,
        toasts,
        addToast,
        fetchChats,
        selectChat,
        startNewChat,
        renameChat,
        deleteChat,
        sendMessage,
        stopGenerating,
        regenerateLastResponse,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export const useChat = () => useContext(ChatContext);
