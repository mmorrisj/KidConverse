import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { User, UserPlus } from "lucide-react";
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
      <div className="min-h-screen bg-chat-bg flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-study-blue border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading students...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-chat-bg p-6 flex items-center">
      <div className="max-w-4xl mx-auto w-full">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-study-blue mb-2">
            Who's learning today? 🤖
          </h1>
          <p className="text-gray-600 text-lg">Tap your picture to start!</p>
        </div>

        <div className="flex flex-wrap justify-center gap-6 mb-10">
          {users && users.length > 0 ? (
            users.map((user) => (
              <button
                key={user.id}
                onClick={() => setPending(user)}
                className="group w-40 rounded-3xl border-4 border-transparent bg-white p-6 text-center shadow-md transition-all hover:-translate-y-1 hover:border-study-blue hover:shadow-xl focus:outline-none focus-visible:border-study-blue"
              >
                <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-full bg-study-blue/10 text-5xl transition-transform group-hover:scale-110">
                  {avatarFor(user)}
                </div>
                <div className="text-xl font-bold text-gray-800">{user.name}</div>
                <div className="text-sm text-gray-500">
                  {user.grade === "K" ? "Kindergarten" : `Grade ${user.grade}`}
                </div>
              </button>
            ))
          ) : (
            <div className="text-center text-gray-500 py-12">
              <User className="w-16 h-16 mx-auto mb-4 text-gray-300" />
              <p className="text-lg">No students yet</p>
              <p className="text-sm">Add the first profile to get started!</p>
            </div>
          )}
        </div>

        <div className="text-center">
          <Card
            className="inline-block cursor-pointer border-2 border-dashed border-gray-300 transition-shadow hover:border-study-blue hover:shadow-lg"
            onClick={onNewUser}
          >
            <CardContent className="flex items-center gap-3 p-5">
              <UserPlus className="h-8 w-8 text-study-blue" />
              <span className="text-lg font-semibold text-gray-700">Add New Student</span>
            </CardContent>
          </Card>
        </div>
      </div>

      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl">
              {pending && `${avatarFor(pending)} Are you ${pending.name}?`}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              Only open your own StudyBuddy. Your chats and practice are saved under your name.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No, go back</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pending) onUserSelect(pending);
              }}
            >
              Yes, that's me!
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
