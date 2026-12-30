import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ParentPinField, useParentPin } from "@/components/ParentPinField";
import { apiRequest } from "@/lib/queryClient";
import type { Chat } from "@shared/schema";

export type ChatAction = { chat: Chat; kind: "rename" | "delete" };

interface ChatManageDialogProps {
  /** The chat being renamed or deleted; null keeps the dialog closed. */
  action: ChatAction | null;
  onClose: () => void;
  onDeleted?: (chatId: string) => void;
}

/** Renames or deletes a chat. Both are a grown-up's job: the server asks for the parent PIN when one is set. */
export function ChatManageDialog({ action, onClose, onDeleted }: ChatManageDialogProps) {
  const queryClient = useQueryClient();
  const parentPin = useParentPin();
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");

  // Start clean each time the dialog opens: the last chat's name and PIN must not carry over.
  useEffect(() => {
    setTitle(action?.chat.title ?? "");
    setProblem("");
    parentPin.setPin("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action?.chat.id, action?.kind]);

  const save = useMutation({
    mutationFn: async ({ chat, kind }: ChatAction) => {
      if (kind === "rename") {
        await apiRequest("PATCH", `/api/chats/${chat.id}`, parentPin.withPin({ title: title.trim() }));
      } else {
        await apiRequest("DELETE", `/api/chats/${chat.id}`, parentPin.withPin({}));
      }
    },
    onSuccess: (_result, { chat, kind }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/chats"] });
      if (kind === "delete") onDeleted?.(chat.id);
      onClose();
    },
    onError: (error: Error, { kind }) => {
      if (parentPin.handleError(error)) return;
      setProblem(kind === "rename" ? "The name could not be saved. Please try again." : "The chat could not be deleted. Please try again.");
    },
  });

  const renaming = action?.kind === "rename";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!action || save.isPending) return;
    if (renaming && !title.trim()) {
      setProblem("Give the chat a name.");
      return;
    }
    setProblem("");
    if (!parentPin.ready()) return;
    save.mutate(action);
  };

  return (
    <Dialog open={!!action} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{renaming ? "Rename chat" : "Delete this chat?"}</DialogTitle>
            <DialogDescription>
              {renaming
                ? "Pick a name that makes this chat easy to find."
                : `“${action?.chat.title ?? ""}” and everything in it will be gone for good.`}
            </DialogDescription>
          </DialogHeader>

          {renaming && (
            <div className="space-y-2">
              <Label htmlFor="chat-title">Chat name</Label>
              <Input id="chat-title" value={title} maxLength={80} autoComplete="off" onChange={(event) => setTitle(event.target.value)} />
            </div>
          )}

          <ParentPinField
            parentPin={parentPin}
            help={renaming ? "A grown-up needs to type their PIN to rename a chat." : "A grown-up needs to type their PIN to delete a chat."}
          />

          {problem && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {problem}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant={renaming ? "default" : "destructive"} disabled={save.isPending || parentPin.loading}>
              {renaming ? (save.isPending ? "Saving..." : "Save name") : save.isPending ? "Deleting..." : "Delete chat"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
