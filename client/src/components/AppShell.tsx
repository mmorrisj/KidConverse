import { useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { BookOpen, ClipboardCheck, ExternalLink, Gamepad2, Layers, LogOut, Menu, MessageCircle, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import { ChatManageDialog, type ChatAction } from "@/components/ChatManageDialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { Chat, User } from "@shared/schema";

interface AppShellProps {
  currentUser: User;
  onLogout: () => void;
  /** Shown beside the menu button on narrow screens. */
  title?: string;
  /** Without it, "New chat" is a link to the chat page. */
  onNewChat?: () => void;
  /** Without it, no recent-chats list is shown. */
  chats?: Chat[];
  selectedChatId?: string | null;
  onSelectChat?: (chatId: string) => void;
  /** Called after a chat has been deleted from the sidebar. */
  onChatDeleted?: (chatId: string) => void;
  children: ReactNode;
}

const row =
  "flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 text-left text-[15px] text-foreground transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-[38px] lg:text-sm";
const rowActive = "bg-sidebar-accent font-medium text-foreground shadow-[inset_2px_0_0_#B08A3E]";

export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <BookOpen aria-hidden className="h-5 w-5 shrink-0 text-primary" />
      <span className="font-serif text-base font-semibold tracking-tight">StudyBuddy</span>
    </div>
  );
}

/** The sidebar's contents. `onNavigate` runs after any choice, so the slide-over can close; `onClose` adds a close button. */
function SidebarBody({
  currentUser,
  onLogout,
  onNewChat,
  chats,
  selectedChatId,
  onSelectChat,
  onNavigate,
  onClose,
  onManageChat,
}: Omit<AppShellProps, "children" | "title" | "onChatDeleted"> & {
  onNavigate: () => void;
  onClose?: () => void;
  onManageChat: (action: ChatAction) => void;
}) {
  const [location] = useLocation();
  const newChat = (
    <>
      <Plus className="h-4 w-4 shrink-0" />
      New chat
    </>
  );
  const newChatClass = cn(row, "border border-border bg-card font-medium text-foreground hover:bg-card hover:border-[#9C988C]");

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between px-4 pb-3 pt-5">
        <Brand />
        {onClose && (
          <button
            type="button"
            aria-label="Close menu"
            className="-my-2 -mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="space-y-1 px-3">
        {onNewChat ? (
          <button
            type="button"
            className={newChatClass}
            onClick={() => {
              onNewChat();
              onNavigate();
            }}
          >
            {newChat}
          </button>
        ) : (
          <Link href="/" className={newChatClass} onClick={onNavigate}>
            {newChat}
          </Link>
        )}
      </div>

      <nav className="mt-3 space-y-1 px-3" aria-label="Screens">
        <Link href="/" className={cn(row, location === "/" && rowActive)} onClick={onNavigate}>
          <MessageCircle className="h-4 w-4 shrink-0" />
          Chat
        </Link>
        <Link
          href="/sol-assessment"
          className={cn(row, location === "/sol-assessment" && rowActive)}
          onClick={onNavigate}
        >
          <ClipboardCheck className="h-4 w-4 shrink-0" />
          SOL practice
        </Link>
        <Link
          href="/flashcards"
          className={cn(row, location === "/flashcards" && rowActive)}
          onClick={onNavigate}
        >
          <Layers className="h-4 w-4 shrink-0" />
          Flashcards
        </Link>
        <a
          href="https://mmorrisj.github.io/MathBlast/"
          target="_blank"
          rel="noreferrer"
          className={row}
          onClick={onNavigate}
        >
          <Gamepad2 className="h-4 w-4 shrink-0" />
          Math Blast
          <ExternalLink aria-hidden className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
        </a>
      </nav>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {chats && (
          <>
            <h2 className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Recent chats</h2>
            {chats.length === 0 ? (
              <p className="px-3 text-sm text-muted-foreground">Your chats will show up here.</p>
            ) : (
              <ul className="space-y-0.5">
                {chats.map((chat) => (
                  <li key={chat.id} className="flex items-center gap-0.5">
                    <button
                      type="button"
                      title={chat.title}
                      aria-current={chat.id === selectedChatId ? "page" : undefined}
                      className={cn(row, "min-w-0 flex-1", chat.id === selectedChatId && rowActive)}
                      onClick={() => {
                        onSelectChat?.(chat.id);
                        onNavigate();
                      }}
                    >
                      <span className="truncate">{chat.title}</span>
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-label={`Options for ${chat.title}`}
                        className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:h-[38px] lg:w-8"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem className="min-h-[40px]" onSelect={() => onManageChat({ chat, kind: "rename" })}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Rename
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="min-h-[40px] text-destructive focus:text-destructive"
                          onSelect={() => onManageChat({ chat, kind: "delete" })}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="space-y-1 border-t border-sidebar-border p-3">
        <Link
          href="/profile"
          title="Edit profile"
          className={cn(row, "h-auto py-2", location === "/profile" && rowActive)}
          onClick={onNavigate}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
            {currentUser.name.charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-foreground">{currentUser.name}</span>
            <span className="block text-xs text-[#5F5E59]">
              {currentUser.grade === "K" ? "Kindergarten" : `Grade ${currentUser.grade}`}
            </span>
          </span>
        </Link>
        <button type="button" className={cn(row, "text-[#5F5E59]")} onClick={onLogout}>
          <LogOut className="h-4 w-4 shrink-0" />
          Switch User
        </button>
      </div>
    </div>
  );
}

/** Sidebar plus page area. The sidebar is fixed on wide screens and a slide-over on narrow ones. */
export function AppShell({ title, children, onChatDeleted, ...sidebar }: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatAction, setChatAction] = useState<ChatAction | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      <aside className="hidden w-[260px] shrink-0 border-r border-sidebar-border lg:block">
        <SidebarBody {...sidebar} onNavigate={() => {}} onManageChat={setChatAction} />
      </aside>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className="w-[280px] max-w-[85vw] border-r-0 p-0 [&>button]:hidden"
          onCloseAutoFocus={(event) => {
            // Put keyboard focus back on the button that opened the menu.
            event.preventDefault();
            menuButton.current?.focus();
          }}
        >
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Chats, practice and your profile</SheetDescription>
          <SidebarBody
            {...sidebar}
            onNavigate={() => setMenuOpen(false)}
            onClose={() => setMenuOpen(false)}
            onManageChat={(action) => {
              // The dialog takes the slide-over's place.
              setMenuOpen(false);
              setChatAction(action);
            }}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-1 border-b border-border px-2 lg:hidden">
          <button
            type="button"
            ref={menuButton}
            aria-label="Open menu"
            className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => setMenuOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{title ?? "StudyBuddy"}</span>
        </header>
        <main className="flex min-h-0 flex-1 flex-col">{children}</main>
      </div>

      <ChatManageDialog action={chatAction} onClose={() => setChatAction(null)} onDeleted={onChatDeleted} />
    </div>
  );
}
