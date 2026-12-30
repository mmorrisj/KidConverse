import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import ChatMessages, { type PendingMessage } from "../components/chat/ChatMessages";
import MessageInput from "../components/chat/MessageInput";
import type { Chat, User } from "@shared/schema";
import { usePacedStream } from "@/hooks/use-paced-stream";

interface ChatPageProps {
  currentUser: User;
  onLogout: () => void;
}

export default function ChatPage({ currentUser, onLogout }: ChatPageProps) {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const { displayed: streamingContent, isStreaming, update: onStreamingUpdate } = usePacedStream();
  const [pendingMessage, setPendingMessage] = useState<PendingMessage | null>(null);
  // The chat the current send and reply belong to (null: a chat still being
  // created). The student may open another chat while the reply arrives; it
  // keeps running, but is only drawn in its own chat.
  const [replyChatId, setReplyChatId] = useState<string | null>(null);

  const { data: chats = [], refetch: refetchChats } = useQuery<Chat[]>({
    queryKey: ['/api/chats', currentUser.id],
    queryFn: async () => {
      const response = await fetch(`/api/chats?userId=${currentUser.id}`);
      if (!response.ok) throw new Error('Failed to fetch chats');
      return response.json();
    },
  });

  const showReply = replyChatId === selectedChatId;
  const selectedChat = chats.find((chat) => chat.id === selectedChatId);

  const handleNewChat = () => {
    setSelectedChatId(null);
  };

  const handleSelectChat = (chatId: string) => {
    setSelectedChatId(chatId);
  };

  const handleChatCreated = (chat: Chat) => {
    setSelectedChatId(chat.id);
    setReplyChatId(chat.id);
    refetchChats();
  };

  // Opens the quiz without touching a reply that may still be arriving elsewhere.
  const handleQuizStarted = (chat: Chat) => {
    setSelectedChatId(chat.id);
    refetchChats();
  };

  return (
    <AppShell
      currentUser={currentUser}
      onLogout={onLogout}
      title={selectedChat?.title}
      chats={chats}
      selectedChatId={selectedChatId}
      onNewChat={handleNewChat}
      onSelectChat={handleSelectChat}
      onChatDeleted={(chatId) => {
        // A deleted chat cannot stay open.
        if (chatId === selectedChatId) setSelectedChatId(null);
      }}
    >
      <div className="min-h-0 flex-1 overflow-hidden">
        <ChatMessages
          chatId={selectedChatId}
          currentUser={currentUser}
          streamingContent={showReply ? streamingContent : ''}
          isStreaming={showReply && isStreaming}
          pendingMessage={showReply ? pendingMessage : null}
        />
      </div>
      <div className="shrink-0">
        <MessageInput
          chatId={selectedChatId}
          currentUser={currentUser}
          onChatCreated={handleChatCreated}
          onPendingMessage={setPendingMessage}
          onSendStart={setReplyChatId}
          onQuizStarted={handleQuizStarted}
          onStreamingUpdate={onStreamingUpdate}
        />
      </div>
    </AppShell>
  );
}
