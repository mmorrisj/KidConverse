import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { Message, Chat } from "@shared/schema";
import { RichMessageRenderer } from '../RichMessageRenderer';

interface ChatMessagesProps {
  chatId: string | null;
  onChatCreated?: (chat: Chat) => void;
  streamingContent?: string;
  isStreaming?: boolean;
}

export default function ChatMessages({ 
  chatId, 
  streamingContent = '', 
  isStreaming = false 
}: ChatMessagesProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { data: messages = [], isLoading } = useQuery<Message[]>({
    queryKey: ['/api/chats', chatId, 'messages'],
    enabled: !!chatId,
  });

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    messagesEndRef.current?.scrollIntoView({ behavior, block: "end" });
  };

  useEffect(() => {
    scrollToBottom(streamingContent ? "smooth" : "instant");
  }, [messages, streamingContent]);

  if (!chatId) {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-study-blue/10">
            <i className="fas fa-robot text-2xl text-study-blue"></i>
          </div>
          <h3 className="mb-2 text-xl font-semibold text-gray-900">
            Welcome to StudyBuddy AI!
          </h3>
          <p className="mb-4 text-gray-600">
            I'm here to help you with your homework and answer questions about school subjects.
            Start a new chat to begin learning together!
          </p>
          <div className="flex items-center justify-center gap-4 text-sm text-gray-500">
            <div className="flex items-center gap-1">
              <i className="fas fa-shield-alt text-green-600"></i>
              <span>Safe & Monitored</span>
            </div>
            <div className="flex items-center gap-1">
              <i className="fas fa-graduation-cap text-study-blue"></i>
              <span>Educational Focus</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-2 h-8 w-8 animate-spin rounded-full border-4 border-study-blue border-t-transparent"></div>
          <p className="text-gray-500">Loading messages...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto px-3 py-4 sm:p-6 space-y-4 sm:space-y-6 scroll-smooth">
      {messages.length === 0 && (
        <div className="flex items-start space-x-4">
          <div className="w-10 h-10 bg-study-green rounded-full flex items-center justify-center flex-shrink-0">
            <i className="fas fa-robot text-white"></i>
          </div>
          <div className="flex-1">
            <div className="bg-ai-msg border border-green-200 rounded-2xl rounded-tl-md p-4 max-w-3xl">
              <p className="text-gray-800 text-base leading-relaxed">
                Hi there! 👋 I'm StudyBuddy, your friendly AI learning assistant. 
                I'm here to help you with your homework and answer any questions you have about school subjects. 
                What would you like to learn about today?
              </p>
            </div>
            <p className="text-xs text-gray-500 mt-2">StudyBuddy • just now</p>
          </div>
        </div>
      )}

      {messages.map((message) => (
        <div
          key={message.id}
          className={`flex items-start space-x-3 sm:space-x-4 ${
            message.role === 'user' ? 'flex-row-reverse space-x-reverse' : ''
          }`}
        >
          <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
            message.role === 'user'
              ? 'bg-study-blue'
              : 'bg-study-green'
          }`}>
            <i className={`fas ${
              message.role === 'user' ? 'fa-user' : 'fa-robot'
            } text-white text-sm`}></i>
          </div>
          <div className="flex-1 min-w-0">
            <div className={`border rounded-2xl p-3 sm:p-4 ${
              message.role === 'user'
                ? 'bg-user-msg border-blue-200 rounded-tr-md ml-auto max-w-[85%] sm:max-w-3xl'
                : 'bg-ai-msg border-green-200 rounded-tl-md max-w-[85%] sm:max-w-3xl'
            }`}>
              {message.imageUrl && (
                <div className="mb-3">
                  <img 
                    src={`${window.location.origin}${message.imageUrl}`}
                    alt="Homework photo"
                    className="max-w-full h-auto rounded-lg border border-gray-200"
                    style={{ maxHeight: '300px' }}
                  />
                </div>
              )}
              {message.role === 'assistant' ? (
                <RichMessageRenderer 
                  content={message.content}
                  className="text-gray-800 text-base leading-relaxed"
                />
              ) : (
                <p className="text-gray-800 text-base leading-relaxed whitespace-pre-wrap">
                  {message.content}
                </p>
              )}
            </div>
            <p className={`text-xs text-gray-500 mt-2 ${
              message.role === 'user' ? 'text-right' : ''
            }`}>
              {message.role === 'user' ? 'You' : 'StudyBuddy'} • {
                new Date(message.createdAt).toLocaleTimeString([], { 
                  hour: '2-digit', 
                  minute: '2-digit' 
                })
              }
            </p>
          </div>
        </div>
      ))}

      {/* Streaming message */}
      {isStreaming && streamingContent && (
        <div className="flex items-start space-x-3 sm:space-x-4">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-study-green rounded-full flex items-center justify-center flex-shrink-0">
            <i className="fas fa-robot text-white text-sm"></i>
          </div>
          <div className="flex-1 min-w-0">
            <div className="bg-ai-msg border border-green-200 rounded-2xl rounded-tl-md p-3 sm:p-4 max-w-[85%] sm:max-w-3xl">
              <RichMessageRenderer 
                content={streamingContent + '|'}
                className="text-gray-800 text-base leading-relaxed"
              />
            </div>
            <p className="text-xs text-gray-500 mt-2 flex items-center">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse mr-2"></div>
              StudyBuddy is typing...
            </p>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
