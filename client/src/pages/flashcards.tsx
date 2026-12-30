import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { AppShell } from "@/components/AppShell";
import { Check, X, RotateCcw, Sparkles } from "lucide-react";
import type { User, Flashcard } from "@shared/schema";

interface FlashcardsPageProps {
  currentUser: User;
  onLogout: () => void;
}

interface DeckStats {
  id: string;
  title: string;
  subject: string;
  gradeBand: string;
  description: string;
  emoji: string;
  totalCards: number;
  newCards: number;
  dueCards: number;
  masteredCards: number;
}

interface SessionCard extends Flashcard {
  box: number; // 0 = never seen
}

type View =
  | { kind: "decks" }
  | { kind: "study"; deck: DeckStats; cards: SessionCard[]; index: number }
  | { kind: "summary"; deck: DeckStats; studied: number; correct: number };

export default function FlashcardsPage({ currentUser, onLogout }: FlashcardsPageProps) {
  const { toast } = useToast();
  const [view, setView] = useState<View>({ kind: "decks" });
  const [showBack, setShowBack] = useState(false);
  const [sessionCorrect, setSessionCorrect] = useState(0);

  const { data: decks = [], isLoading } = useQuery<DeckStats[]>({
    queryKey: ["/api/flashcards/decks", currentUser.id],
    queryFn: async () => {
      const response = await fetch(`/api/flashcards/decks?userId=${currentUser.id}`);
      if (!response.ok) throw new Error("Failed to fetch decks");
      return response.json();
    },
  });

  const startSession = useMutation({
    mutationFn: async (deck: DeckStats) => {
      const response = await fetch(
        `/api/flashcards/decks/${deck.id}/session?userId=${currentUser.id}`,
      );
      if (!response.ok) throw new Error("Failed to start session");
      return { deck, cards: (await response.json()) as SessionCard[] };
    },
    onSuccess: ({ deck, cards }) => {
      if (cards.length === 0) {
        toast({
          title: "All caught up! ✨",
          description: "No cards are due in this deck right now. Come back later!",
        });
        return;
      }
      setSessionCorrect(0);
      setShowBack(false);
      setView({ kind: "study", deck, cards, index: 0 });
    },
    onError: () => {
      toast({ title: "Oops!", description: "Couldn't start the session. Try again.", variant: "destructive" });
    },
  });

  const review = useMutation({
    mutationFn: async ({ card, correct }: { card: SessionCard; correct: boolean }) => {
      const response = await apiRequest("POST", "/api/flashcards/review", {
        userId: currentUser.id,
        cardId: card.id,
        correct,
      });
      return response.json() as Promise<{ box: number; mastered: boolean }>;
    },
    // No automatic retry: if only the reply was lost, a second try would count the card twice.
    // These live here, not on each mutate() call: React Query only runs the
    // per-call versions for the latest card.
    onSuccess: (result, { correct, card }) => {
      if (correct && result.mastered && card.box < result.box) {
        toast({ title: "Mastered! 🌟", description: `You've got "${card.back}" down cold.` });
      }
    },
    onError: (_error, { card }) => {
      toast({
        title: "That card wasn't saved",
        description: `"${card.front}" will come back another time.`,
        variant: "destructive",
      });
    },
    // The deck counts are only right once the save has finished.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["/api/flashcards/decks", currentUser.id] }),
  });

  const grade = (correct: boolean) => {
    if (view.kind !== "study") return;
    const card = view.cards[view.index];
    review.mutate({ card, correct });

    const correctCount = sessionCorrect + (correct ? 1 : 0);
    setSessionCorrect(correctCount);
    setShowBack(false);
    if (view.index + 1 < view.cards.length) {
      setView({ ...view, index: view.index + 1 });
    } else {
      setView({ kind: "summary", deck: view.deck, studied: view.cards.length, correct: correctCount });
    }
  };

  const backToDecks = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/flashcards/decks", currentUser.id] });
    setShowBack(false);
    setView({ kind: "decks" });
  };

  return (
    <AppShell currentUser={currentUser} onLogout={onLogout} title="Flashcards">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
          {view.kind === "decks" && (
            <>
              <div className="mb-8">
                <h1 className="mb-1 font-serif text-2xl font-semibold tracking-tight">Flashcards</h1>
                <p className="text-muted-foreground">
                  Short practice sessions that remember what you find tricky, {currentUser.name}.
                  Miss a card and it comes back sooner; nail it and it waits longer.
                </p>
              </div>
              {isLoading ? (
                <div className="py-12 text-center">
                  <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                  <p className="text-muted-foreground">Loading decks...</p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {decks.map((deck) => {
                    const ready = deck.dueCards + deck.newCards;
                    return (
                      <Card key={deck.id} className="flex flex-col">
                        <CardHeader className="pb-2">
                          <CardTitle className="flex items-center gap-2 font-serif text-lg">
                            <span className="text-2xl">{deck.emoji}</span>
                            {deck.title}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-1 flex-col gap-3">
                          <p className="text-sm text-muted-foreground">{deck.description}</p>
                          <div className="flex flex-wrap gap-2">
                            <Badge variant="secondary">Grades {deck.gradeBand}</Badge>
                            {deck.dueCards > 0 && (
                              <Badge className="border border-[#EBD9A7] bg-[#FDF6E3] text-[#8A6D1A] hover:bg-[#FDF6E3]">
                                {deck.dueCards} to review
                              </Badge>
                            )}
                            {deck.newCards > 0 && <Badge>{deck.newCards} new</Badge>}
                            <Badge variant="outline">
                              {deck.masteredCards}/{deck.totalCards} mastered
                            </Badge>
                          </div>
                          <div className="mt-auto">
                            <Button
                              className="w-full"
                              disabled={ready === 0 || startSession.isPending}
                              onClick={() => startSession.mutate(deck)}
                            >
                              {ready === 0 ? (
                                <>
                                  <Sparkles className="mr-2 h-4 w-4" /> All caught up!
                                </>
                              ) : (
                                "Study now"
                              )}
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {view.kind === "study" && (
            <div className="mx-auto max-w-2xl">
              <div className="mb-4 flex items-center justify-between">
                <h1 className="text-lg font-semibold tracking-tight">
                  {view.deck.emoji} {view.deck.title}
                </h1>
                <span className="text-sm text-muted-foreground">
                  Card {view.index + 1} of {view.cards.length}
                </span>
              </div>
              <div className="mb-6 h-2 rounded-full bg-muted">
                <div
                  className="h-2 rounded-full bg-primary transition-all"
                  style={{ width: `${(view.index / view.cards.length) * 100}%` }}
                ></div>
              </div>
              <Card className="flex min-h-[16rem] flex-col">
                <CardContent className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
                  {view.cards[view.index].box === 0 && <Badge>New card</Badge>}
                  <p className="text-2xl font-semibold">
                    {view.cards[view.index].front}
                  </p>
                  {showBack ? (
                    <p className="text-3xl font-bold text-primary">
                      {view.cards[view.index].back}
                    </p>
                  ) : (
                    view.cards[view.index].hint && (
                      <p className="text-sm text-muted-foreground">
                        Hint: {view.cards[view.index].hint}
                      </p>
                    )
                  )}
                </CardContent>
              </Card>
              <div className="mt-6 flex justify-center gap-3">
                {!showBack ? (
                  <Button size="lg" onClick={() => setShowBack(true)}>
                    Show answer
                  </Button>
                ) : (
                  <>
                    <Button
                      size="lg"
                      variant="outline"
                      className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => grade(false)}
                    >
                      <X className="mr-2 h-5 w-5" /> Not yet
                    </Button>
                    <Button size="lg" onClick={() => grade(true)}>
                      <Check className="mr-2 h-5 w-5" /> I got it!
                    </Button>
                  </>
                )}
              </div>
              <div className="mt-4 text-center">
                <Button variant="ghost" size="sm" onClick={backToDecks}>
                  End session
                </Button>
              </div>
            </div>
          )}

          {view.kind === "summary" && (
            <div className="mx-auto max-w-md text-center">
              <div className="mb-4 text-5xl">{view.correct === view.studied ? "🏆" : "💪"}</div>
              <h1 className="mb-1 text-2xl font-semibold tracking-tight">Nice work!</h1>
              <p className="mb-6 text-muted-foreground">
                You got {view.correct} of {view.studied} cards right in {view.deck.title}.
                {view.correct < view.studied && " The ones you missed will come back first next time."}
              </p>
              <div className="flex justify-center gap-3">
                <Button variant="outline" onClick={backToDecks}>
                  <RotateCcw className="mr-2 h-4 w-4" /> All decks
                </Button>
                <Button
                  onClick={() => startSession.mutate(view.deck)}
                  disabled={startSession.isPending}
                >
                  Study again
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
