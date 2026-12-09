import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IdentityCheckDialog } from "@/components/IdentityCheckDialog";
import { UserPlus } from "lucide-react";
import type { User as UserType } from "@shared/schema";

interface UserSelectorProps {
  onUserSelect: (user: UserType) => void;
  onNewUser: () => void;
}

// Stable, friendly avatar per student - one tap on your face and you're in.
const AVATARS = ["🦊", "🐼", "🦁", "🐸", "🦉", "🐬", "🦄", "🐯", "🐨", "🦋", "🐢", "🚀"];

function avatarFor(user: UserType): string {
  let hash = 0;
  for (const ch of user.id + user.name) {
    hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  }
  return AVATARS[hash % AVATARS.length];
}

export function UserSelector({ onUserSelect, onNewUser }: UserSelectorProps) {
  const { data: users, isLoading } = useQuery<UserType[]>({
    queryKey: ["/api/users"],
  });
  // The student picked on the screen, waiting for "Yes, that's me".
  const [pending, setPending] = useState<UserType | null>(null);

  if (isLoading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[#FFF7EC]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#6C4DF4] border-t-transparent" aria-label="Loading students" />
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-y-auto bg-[#FFF7EC] px-5 py-10 font-display text-[#2B2140]">
      <div className="m-auto w-full max-w-3xl">
        <div className="mb-10 text-center">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Who's learning today?</h1>
          <p className="mt-2 text-lg font-semibold text-[#6B6080]">Tap your picture to start.</p>
        </div>

        <div className="mb-10 flex flex-wrap justify-center gap-5 sm:gap-6">
          {users && users.length > 0 ? (
            users.map((user) => (
              <button
                key={user.id}
                onClick={() => setPending(user)}
                className="w-36 rounded-[28px] bg-white px-4 pb-5 pt-6 text-center shadow-[0_6px_0_#EADFCB] transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_0_#EADFCB] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6C4DF4]/40 active:translate-y-1 active:shadow-[0_2px_0_#EADFCB] sm:w-44"
              >
                <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-[#FFEFD2] text-5xl sm:h-24 sm:w-24 sm:text-6xl">
                  {avatarFor(user)}
                </div>
                <div className="truncate text-xl font-extrabold">{user.name}</div>
                <div className="text-sm font-semibold text-[#6B6080]">
                  {user.grade === "K" ? "Kindergarten" : `Grade ${user.grade}`}
                </div>
              </button>
            ))
          ) : (
            <div className="py-8 text-center text-[#6B6080]">
              <p className="text-xl font-bold">No students yet</p>
              <p className="font-semibold">Add the first profile to get started.</p>
            </div>
          )}
        </div>

        <div className="text-center">
          <button
            onClick={onNewUser}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[#6C4DF4] px-7 text-lg font-extrabold text-white shadow-[0_5px_0_#4B30C9] transition-all hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6C4DF4]/40 active:translate-y-1 active:shadow-[0_1px_0_#4B30C9]"
          >
            <UserPlus className="h-5 w-5" />
            Add new student
          </button>
        </div>

        <div className="mt-6 text-center">
          <a href="/parent" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            Parent overview
          </a>
        </div>
      </div>

      <IdentityCheckDialog
        open={pending !== null}
        title={pending ? `${avatarFor(pending)} Are you ${pending.name}?` : ""}
        yesLabel="Yes, that's me!"
        noLabel="No, go back"
        onYes={() => {
          if (pending) onUserSelect(pending);
        }}
        onNo={() => setPending(null)}
      />
    </div>
  );
}
