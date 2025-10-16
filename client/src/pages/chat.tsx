import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigation } from "@/components/Navigation";
import ChatSidebar from "../components/chat/ChatSidebar";
import ChatMessages from "../components/chat/ChatMessages";
import MessageInput from "../components/chat/MessageInput";
import type { Chat, User } from "@shared/schema";

interface ChatPageProps {
  currentUser: User;
  onLogout?: () => void;
}

export default function ChatPage({ currentUser, onLogout }: ChatPageProps) {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [streamingContent, setStreamingContent] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);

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
    setIsSidebarOpen(false);
  };

  const handleSelectChat = (chatId: string) => {
    setSelectedChatId(chatId);
    setIsSidebarOpen(false);
    setIsStreaming(false);
    setStreamingContent('');
  };

  const handleChatCreated = (chat: Chat) => {
    setSelectedChatId(chat.id);
    refetchChats();
  };

  return (
    <div className="flex h-dvh flex-col bg-chat-bg overflow-hidden">
      <Navigation currentUser={currentUser} onLogout={onLogout || (() => {})} />
      <div className="flex-1 w-full min-h-0 overflow-hidden">
        <div className="mx-auto flex h-full w-full max-w-6xl overflow-hidden px-0 sm:px-4 lg:px-8">
          {/* Mobile Sidebar Overlay */}
          {isSidebarOpen && (
            <div
              className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm lg:hidden"
              onClick={() => setIsSidebarOpen(false)}
            >
              <div
                className="h-full w-80 bg-white shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <ChatSidebar
                  chats={chats}
                  selectedChatId={selectedChatId}
                  onNewChat={handleNewChat}
                  onSelectChat={handleSelectChat}
                  currentUser={currentUser}
                  onLogout={onLogout}
                />
              </div>
            </div>
          )}

          {/* Desktop Sidebar */}
          <div className="hidden w-[20rem] flex-col border-r border-gray-200 bg-white lg:flex">
            <ChatSidebar
              chats={chats}
              selectedChatId={selectedChatId}
              onNewChat={handleNewChat}
              onSelectChat={handleSelectChat}
              currentUser={currentUser}
              onLogout={onLogout}
            />
          </div>

          {/* Main Chat Area */}
          <main className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-[#f9fafc]">
            {/* Chat Header */}
            <header className="border-b border-gray-200 bg-white px-3 py-2 sm:px-6 sm:py-3 flex-shrink-0">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <button
                    className="rounded-lg p-2 hover:bg-gray-100 lg:hidden"
                    onClick={() => setIsSidebarOpen(true)}
                  >
                    <i className="fas fa-bars text-lg text-gray-600"></i>
                  </button>
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-study-green">
                      <i className="fas fa-robot text-sm text-white"></i>
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-gray-900">
                        {selectedChat?.title || "StudyBuddy AI"}
                      </h2>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-green-400"></span>
                        <span className="text-sm text-gray-500">Online & Ready to Help</span>
                      </div>
                    </div>
                  </div>
                </div>

                {selectedChat && (
                  <div className="flex items-center justify-end gap-2">
                    <button
                      className="rounded-lg p-2 text-gray-600 transition hover:bg-gray-100"
                      title="Clear Chat"
                      onClick={() => {
                        if (confirm("Are you sure you want to delete this chat?")) {
                          // TODO: Implement delete chat
                        }
                      }}
                    >
                      <i className="fas fa-trash-alt"></i>
                    </button>
                  </div>
                )}
              </div>
            </header>

            <div className="flex flex-1 flex-col min-h-0">
              <div className="flex-1 min-h-0 overflow-hidden">
                <ChatMessages
                  chatId={selectedChatId}
                  onChatCreated={handleChatCreated}
                  streamingContent={streamingContent}
                  isStreaming={isStreaming}
                />
              </div>

              <div className="flex-shrink-0">
                <MessageInput
                  chatId={selectedChatId}
                  currentUser={currentUser}
                  onChatCreated={handleChatCreated}
                  onStreamingUpdate={(content, streaming) => {
                    setStreamingContent(content);
                    setIsStreaming(streaming);
                  }}
                />
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
