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

interface IdentityCheckDialogProps {
  open: boolean;
  title: string;
  yesLabel: string;
  noLabel: string;
  onYes: () => void;
  onNo: () => void;
}

/** "Is this you?" A reminder of whose account is open, not a lock. */
export function IdentityCheckDialog({ open, title, yesLabel, noLabel, onYes, onNo }: IdentityCheckDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent onEscapeKeyDown={onNo}>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl tracking-tight">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-[15px]">
            Only open your own StudyBuddy. Your chats and practice are saved under your name.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11" onClick={onNo}>{noLabel}</AlertDialogCancel>
          <AlertDialogAction className="h-11" onClick={onYes}>{yesLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
