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
  const { data: users, isLoading, isError, refetch } = useQuery<UserType[]>({
    queryKey: ["/api/users"],
  });
  // The student picked on the screen, waiting for "Yes, that's me".
  const [pending, setPending] = useState<UserType | null>(null);

  if (isLoading) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[#FAF7F0]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#1D3557] border-t-transparent" aria-label="Loading students" />
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-y-auto bg-[#FAF7F0] px-5 py-10 font-display text-[#1D3557]">
      <div className="m-auto w-full max-w-3xl">
        <div className="mb-10 text-center">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Who's learning today?</h1>
          <p className="mt-2 text-lg font-semibold text-[#5C6B7A]">Tap your picture to start.</p>
        </div>

        <div className="mb-10 flex flex-wrap justify-center gap-5 sm:gap-6">
          {users && users.length > 0 ? (
            users.map((user) => (
              <button
                key={user.id}
                onClick={() => setPending(user)}
                className="w-36 rounded-[28px] bg-white px-4 pb-5 pt-6 text-center shadow-[0_6px_0_#E3DCCC] transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_0_#E3DCCC] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D3557]/40 active:translate-y-1 active:shadow-[0_2px_0_#E3DCCC] sm:w-44"
              >
                <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-[#F4EFE6] text-5xl sm:h-24 sm:w-24 sm:text-6xl">
                  {avatarFor(user)}
                </div>
                <div className="truncate text-xl font-extrabold">{user.name}</div>
                <div className="text-sm font-semibold text-[#5C6B7A]">
                  {user.grade === "K" ? "Kindergarten" : `Grade ${user.grade}`}
                </div>
              </button>
            ))
          ) : isError ? (
            <div className="py-8 text-center">
              <p className="text-xl font-bold">StudyBuddy isn't answering</p>
              <p className="mb-4 font-semibold">Check that you're on the home Wi-Fi.</p>
              <button type="button" onClick={() => refetch()} className="font-bold underline underline-offset-4">
                Try again
              </button>
            </div>
          ) : (
            <div className="py-8 text-center text-[#5C6B7A]">
              <p className="text-xl font-bold">No students yet</p>
              <p className="font-semibold">Add the first profile to get started.</p>
            </div>
          )}
        </div>

        <div className="text-center">
          <button
            onClick={onNewUser}
            className="inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[#1D3557] px-7 text-lg font-extrabold text-white shadow-[0_5px_0_#14263E] transition-all hover:brightness-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#1D3557]/40 active:translate-y-1 active:shadow-[0_1px_0_#14263E]"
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
