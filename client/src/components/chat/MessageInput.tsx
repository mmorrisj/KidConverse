import { useState, useRef, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Chat, Message, User } from "@shared/schema";
import { ObjectUploader } from "../ObjectUploader";
import QuizSelector from "../QuizSelector";
import type { UploadResult } from "@uppy/core";
import { ArrowUp, Camera, Image as ImageIcon, Mic, MicOff, ShieldCheck, X } from "lucide-react";

// Extend the Window interface to include speech recognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface MessageInputProps {
  chatId: string | null;
  currentUser: User;
  onChatCreated?: (chat: Chat) => void;
  // Streaming callback. Returning a promise from the end-of-stream call lets the
  // page finish its paced reveal before we refetch the persisted messages.
  onStreamingUpdate?: (content: string, isStreaming: boolean) => void | Promise<void>;
  /** Called with the message as soon as it is sent, and with null once the server has it or the send failed. */
  onPendingMessage?: (message: { content: string; hasImage: boolean } | null) => void;
}

export default function MessageInput({ chatId, currentUser, onChatCreated, onStreamingUpdate, onPendingMessage }: MessageInputProps) {
  const [message, setMessage] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Speech recognition states
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<any>(null);

  // Placeholder for setError, assuming it's defined elsewhere or meant to be added
  const [error, setError] = useState<string>("");
  // Placeholder for setIsLoading, assuming it's defined elsewhere or meant to be added
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // State for handling file uploads within the input component
  const [content, setContent] = useState<string>(""); // Renamed from 'message' for clarity in handleSubmit
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      setSpeechSupported(true);
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      
      if (recognitionRef.current) {
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        recognitionRef.current.lang = 'en-US';
        
        recognitionRef.current.onstart = () => {
          setIsListening(true);
        };
        
        recognitionRef.current.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setMessage(prev => {
            const newMessage = prev + (prev ? ' ' : '') + transcript;
            // Trigger auto-resize after state update
            setTimeout(() => autoResizeTextarea(), 0);
            return newMessage;
          });
        };
        
        recognitionRef.current.onerror = (event: any) => {
          console.error('Speech recognition error:', event.error);
          setIsListening(false);
          if (event.error !== 'aborted') {
            toast({
              title: "Voice input error",
              description: "Could not recognize speech. Please try again.",
              variant: "destructive",
            });
          }
        };
        
        recognitionRef.current.onend = () => {
          setIsListening(false);
        };
      }
    }
    
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [toast]);

  // Auto-resize textarea function
  const autoResizeTextarea = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      const newHeight = Math.min(textarea.scrollHeight, 120); // Max height of ~3-4 lines
      textarea.style.height = `${newHeight}px`;
    }
  };

  // Handle message change with auto-resize
  const handleMessageChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(e.target.value);
    autoResizeTextarea();
  };

  // Auto-resize when message changes
  useEffect(() => {
    autoResizeTextarea();
  }, [message]);

  const toggleSpeechRecognition = () => {
    if (!recognitionRef.current) return;
    
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
      } catch (error) {
        console.error('Error starting speech recognition:', error);
        toast({
          title: "Voice input unavailable",
          description: "Could not start voice input. Please type your question.",
          variant: "destructive",
        });
      }
    }
  };

  const createChatMutation = useMutation({
    mutationFn: async (title: string) => {
      const response = await apiRequest("POST", "/api/chats", {
        title,
        userId: currentUser.id
      });
      return response.json();
    },
    onSuccess: (chat: Chat) => {
      queryClient.invalidateQueries({ queryKey: ['/api/chats'] });
      onChatCreated?.(chat);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create new chat",
        variant: "destructive",
      });
    },
  });

  // This mutation is now largely replaced by the direct fetch in sendMessage,
  // but we keep it for potential future use or if other parts of the app rely on it.
  // However, the core logic for sending a message and handling streaming is in sendMessage.
  const sendMessageMutation = useMutation({
    mutationFn: async ({ chatId, content, imageUrl }: { chatId: string; content: string; imageUrl?: string }) => {
      setIsLoading(true); // Ensure loading state is managed
      // The actual streaming logic is handled within the sendMessage function below,
      // which replaces the direct fetch call here. This mutation might become redundant.
      // For now, we'll just return a placeholder or the original fetch if needed.

      // Directly calling the updated sendMessage logic here to ensure consistency.
      // This might need refactoring depending on how tanstack-query should interact with streaming.
      await sendMessage(content, undefined, imageUrl); // Passing imageUrl as undefined because it's handled within sendMessage
      return { success: true }; // Placeholder return
    },
    onSuccess: () => {
      // Invalidation is now handled within the sendMessage function after streaming is complete.
      // queryClient.invalidateQueries({ queryKey: ['/api/chats', chatId, 'messages'] });
      // queryClient.invalidateQueries({ queryKey: ['/api/chats'] });
      setMessage("");
      setUploadedImageUrl(null);
      setIsLoading(false); // Ensure loading state is reset
    },
    onError: (error: Error) => {
      setIsLoading(false); // Ensure loading state is reset
      toast({
        title: "Error",
        description: error.message || "Failed to send message",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async () => {
    const messageContent = message.trim();
    if (!messageContent && !uploadedImageUrl) return; // Allow sending just an image

    // Show the message in the chat and empty the box straight away.
    onPendingMessage?.({ content: messageContent, hasImage: !!uploadedImageUrl });
    setMessage("");
    if (textareaRef.current) textareaRef.current.style.height = '44px';

    if (!chatId) {
      // Create new chat first
      const title = messageContent.length > 50 ? messageContent.substring(0, 47) + "..." : messageContent;
      let newChat: Chat;
      try {
        newChat = await createChatMutation.mutateAsync(title);
      } catch {
        // The mutation's onError has told the student; give the words back to try again.
        onPendingMessage?.(null);
        setMessage(messageContent);
        return;
      }

      // Send message to new chat
      // Use the direct sendMessage function for streaming
      await sendMessage(messageContent, undefined, uploadedImageUrl || undefined, newChat.id);
    } else {
      // Send message to existing chat
      // Use the direct sendMessage function for streaming
      await sendMessage(messageContent, undefined, uploadedImageUrl || undefined, chatId);
    }
    setUploadedImageUrl(null);
  };

  const handleImageUpload = async () => {
    try {
      const response = await apiRequest("POST", "/api/objects/upload");
      const data = await response.json();
      return {
        method: "PUT" as const,
        url: data.uploadURL,
      };
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to prepare image upload",
        variant: "destructive",
      });
      throw error;
    }
  };

  const handleUploadComplete = (result: UploadResult<Record<string, unknown>, Record<string, unknown>>) => {
    if (result.successful && result.successful.length > 0) {
      const uploadedFile = result.successful[0];
      setUploadedImageUrl(uploadedFile.uploadURL || null);
      toast({
        title: "Success",
        description: "Image uploaded! Now you can ask me to check your work.",
      });
    }
  };

  const removeImage = () => {
    setUploadedImageUrl(null);
    setImageFile(null);
    setImagePreview(null);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // This function is the core of the streaming logic.
  // It replaces the previous direct fetch in the old sendMessageMutation.
  const sendMessage = async (messageContent: string, imageFile?: File, imageUrl?: string, targetChatId?: string) => {
    const activeChatId = targetChatId || chatId;
    if (!messageContent.trim() && !imageUrl) return; // Allow sending just an image

    let serverHasMessage = false;
    try {
      setIsLoading(true);
      setError(""); // Clear previous errors

      // If no chat exists, create one first
      let currentChatId = activeChatId;
      if (!currentChatId) {
        const title = messageContent.length > 50 ? messageContent.substring(0, 47) + "..." : messageContent;
        const newChatResponse = await apiRequest("POST", "/api/chats", {
          title,
          userId: currentUser.id,
        });

        if (!newChatResponse.ok) {
          const error = await newChatResponse.json();
          throw new Error(error.message || "Failed to create chat");
        }

        const newChat = await newChatResponse.json();
        currentChatId = newChat.id;
        onChatCreated?.(newChat); // Callback to update parent state if needed
      }

      // Send message with streaming support
      const response = await fetch(`/api/chats/${currentChatId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: messageContent, imageUrl }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to send message");
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        onStreamingUpdate?.('', true); // Start streaming
        let streamingContent = '';
        let buffered = ''; // partial SSE line carried across reads

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffered += decoder.decode(value, { stream: true });
          const lines = buffered.split('\n');
          buffered = lines.pop() ?? ''; // last element is incomplete (or '')

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.slice(6));

                if (data.type === 'userMessage') {
                  // The server has saved it: swap the pending copy for the real one.
                  // Stop any older fetch of this chat from landing after, and wiping, the new message.
                  await queryClient.cancelQueries({ queryKey: ['/api/chats', currentChatId, 'messages'] });
                  queryClient.setQueryData<Message[]>(
                    ['/api/chats', currentChatId, 'messages'],
                    (old = []) => (old.some((m) => m.id === data.message.id) ? old : [...old, data.message]),
                  );
                  serverHasMessage = true;
                  onPendingMessage?.(null);
                } else if (data.type === 'aiChunk') {
                  streamingContent += data.chunk;
                  onStreamingUpdate?.(streamingContent, true);
                } else if (data.type === 'error') {
                  onStreamingUpdate?.('', false);
                  toast({
                    title: "StudyBuddy had a hiccup",
                    description: data.message || "Please try asking your question again!",
                  });
                  await queryClient.invalidateQueries({
                    queryKey: ['/api/chats', currentChatId, 'messages']
                  });
                } else if (data.type === 'complete') {
                  await onStreamingUpdate?.('', false); // wait for the paced reveal to finish
                  // Invalidate and refetch queries when complete
                  await queryClient.invalidateQueries({
                    queryKey: ['/api/chats', currentChatId, 'messages']
                  });
                  await queryClient.invalidateQueries({
                    queryKey: ['/api/chats']
                  });
                }
              } catch (e) {
                console.error('Error parsing streaming data:', e);
              }
            }
          }
        }
      }

    } catch (error) {
      console.error("Failed to send message:", error);
      setError(error instanceof Error ? error.message : "Failed to send message");
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send message",
        variant: "destructive",
      });
      onStreamingUpdate?.('', false); // Ensure streaming is marked as false on error
      // Nothing was saved if the pending copy is still showing, so give the words back.
      if (!serverHasMessage) setMessage(messageContent);
    } finally {
      setIsLoading(false);
      onPendingMessage?.(null);
      setImageFile(null);
      setUploadedImageUrl(null); // Also clear the uploaded image URL
      setImagePreview(null);
    }
  };

  const handleQuizSelect = (topic: string, question: string) => {
    setMessage(question);
    autoResizeTextarea();
    // Auto-submit the quiz question
    setTimeout(() => {
      handleSubmit();
    }, 100);
  };

  const isSubmitting = createChatMutation.isPending || isLoading; // Use isLoading from the sendMessage function

  const toolButton =
    "flex h-11 w-11 items-center justify-center rounded-full bg-transparent p-0 text-muted-foreground shadow-none transition-colors hover:bg-muted hover:text-foreground";

  return (
    <div className="px-3 pb-3 pt-1 sm:px-6 sm:pb-4">
      <div className="mx-auto w-full max-w-[720px]">
        <div className="rounded-2xl border border-border bg-card shadow-[0_2px_12px_rgba(28,28,26,0.06)] transition-colors focus-within:border-[#9C988C]">
          {uploadedImageUrl && (
            <div className="mx-3 mt-3 flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm">
              <span className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" />
                Homework photo attached
              </span>
              <button
                type="button"
                onClick={removeImage}
                aria-label="Remove photo"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-destructive"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <Textarea
            ref={textareaRef}
            value={message}
            onChange={handleMessageChange}
            onKeyPress={handleKeyPress}
            placeholder={uploadedImageUrl ? "Ask me to check your work..." : isListening ? "Listening... Speak your question" : "Ask about your homework..."}
            aria-label="Message"
            className="max-h-[120px] min-h-[44px] resize-none overflow-y-auto border-0 bg-transparent px-4 pb-1 pt-3 shadow-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
            rows={1}
            disabled={isSubmitting}
            style={{ height: '44px' }}
            onInput={autoResizeTextarea}
          />

          <div className="flex items-center gap-1 px-2 pb-2">
            <ObjectUploader
              maxNumberOfFiles={1}
              maxFileSize={10485760}
              onGetUploadParameters={handleImageUpload}
              onComplete={handleUploadComplete}
              buttonClassName={toolButton}
            >
              <Camera className="!h-5 !w-5" aria-label="Add a homework photo" />
            </ObjectUploader>

            {speechSupported && (
              <Button
                onClick={toggleSpeechRecognition}
                disabled={isSubmitting}
                className={isListening ? `${toolButton} bg-destructive text-destructive-foreground hover:bg-destructive hover:text-destructive-foreground` : toolButton}
                title={isListening ? "Stop listening" : "Start voice input"}
              >
                {isListening ? <MicOff className="!h-5 !w-5" /> : <Mic className="!h-5 !w-5" />}
              </Button>
            )}

            <QuizSelector currentUser={currentUser} onQuizSelect={handleQuizSelect} />

            <Button
              onClick={handleSubmit}
              disabled={!message.trim() && !uploadedImageUrl || isSubmitting}
              aria-label="Send"
              className="ml-auto h-11 w-11 rounded-full p-0 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
            >
              {isSubmitting ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : (
                <ArrowUp className="!h-5 !w-5" />
              )}
            </Button>
          </div>
        </div>

        <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5" />
          Safe &amp; monitored
        </p>
      </div>
    </div>
  );
}
