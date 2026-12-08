import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import ChatMessages, { type PendingMessage } from "../components/chat/ChatMessages";
import MessageInput from "../components/chat/MessageInput";
import type { Chat, User } from "@shared/schema";

interface ChatPageProps {
  currentUser: User;
  onLogout?: () => void;
}

export default function ChatPage({ currentUser, onLogout }: ChatPageProps) {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [streamingContent, setStreamingContent] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [pendingMessage, setPendingMessage] = useState<PendingMessage | null>(null);

  const { data: chats = [], refetch: refetchChats } = useQuery<Chat[]>({
    queryKey: ['/api/chats', currentUser.id],
    queryFn: async () => {
      const response = await fetch(`/api/chats?userId=${currentUser.id}`);
      if (!response.ok) throw new Error('Failed to fetch chats');
      return response.json();
    },
  });

  const selectedChat = chats.find((chat) => chat.id === selectedChatId);

  const handleNewChat = () => {
    setSelectedChatId(null);
  };

  const handleSelectChat = (chatId: string) => {
    setSelectedChatId(chatId);
    setIsStreaming(false);
    setStreamingContent('');
  };

  const handleChatCreated = (chat: Chat) => {
    setSelectedChatId(chat.id);
    refetchChats();
  };

  return (
    <AppShell
      currentUser={currentUser}
      onLogout={onLogout || (() => {})}
      title={selectedChat?.title}
      chats={chats}
      selectedChatId={selectedChatId}
      onNewChat={handleNewChat}
      onSelectChat={handleSelectChat}
    >
      <div className="min-h-0 flex-1 overflow-hidden">
        <ChatMessages
          chatId={selectedChatId}
          currentUser={currentUser}
          streamingContent={streamingContent}
          isStreaming={isStreaming}
          pendingMessage={pendingMessage}
        />
      </div>
      <div className="shrink-0">
        <MessageInput
          chatId={selectedChatId}
          currentUser={currentUser}
          onChatCreated={handleChatCreated}
          onPendingMessage={setPendingMessage}
          onStreamingUpdate={(content, streaming) => {
            setStreamingContent(content);
            setIsStreaming(streaming);
          }}
        />
      </div>
    </AppShell>
  );
}
