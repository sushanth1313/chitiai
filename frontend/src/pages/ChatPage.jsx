import { useState } from 'react';
import Sidebar from '../components/Sidebar';
import TopBar from '../components/TopBar';
import ChatArea from '../components/ChatArea';
import ChatInput from '../components/ChatInput';
import SettingsModal from '../components/SettingsModal';
import ToastContainer from '../components/ToastContainer';
import { useChat } from '../context/ChatContext';

export default function ChatPage() {
  const { sendMessage } = useChat();
  const [inputValue, setInputValue] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleSend = async (text) => {
    const prompt = text.trim();
    if (!prompt) return;
    setInputValue('');
    await sendMessage(prompt);
  };

  return (
    <div className="h-screen w-full flex overflow-hidden chitti-canvas-bg">
      <ToastContainer />

      <Sidebar
        isOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full relative">
        <TopBar
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          isSidebarCollapsed={sidebarCollapsed}
          onExpandSidebar={() => setSidebarCollapsed(false)}
        />

        <ChatArea onSelectPrompt={(prompt) => handleSend(prompt)} />

        <ChatInput
          value={inputValue}
          onChange={setInputValue}
          onSend={handleSend}
        />
      </main>

      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
