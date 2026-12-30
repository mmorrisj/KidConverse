import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest, type ApiError } from "@/lib/queryClient";

interface MasteryEntry {
  solId: string;
  description: string;
  subject: string;
  pct: number;
  count: number;
}

interface KidOverview {
  user: { id: string; name: string; grade: string };
  weakest: MasteryEntry[];
  strongest: MasteryEntry[];
  totalAttempts: number;
  attemptsThisWeek: number;
  chatsThisWeek: number;
  decks: { title: string; emoji: string; mastered: number; started: number; total: number }[];
}

function TopicLine({ entry }: { entry: MasteryEntry }) {
  return (
    <li className="flex items-start justify-between gap-3 py-1.5">
      <span className="text-sm leading-snug">
        {entry.description}{" "}
        <span className="text-muted-foreground">
          ({entry.count} {entry.count === 1 ? "try" : "tries"})
        </span>
      </span>
      <span className="shrink-0 text-sm font-semibold tabular-nums">{entry.pct}%</span>
    </li>
  );
}

// Progress overview for parents: PIN-gated (same household PIN as profile
// edits), outside the kid-facing AppShell on purpose.
export default function ParentOverview() {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [overview, setOverview] = useState<KidOverview[] | null>(null);

  const { data: pinInfo } = useQuery<{ required: boolean }>({ queryKey: ["/api/parent-pin"] });

  const load = useMutation({
    mutationFn: async (parentPin: string) => {
      const response = await apiRequest("POST", "/api/parent/overview", { parentPin });
      return (await response.json()) as KidOverview[];
    },
    onSuccess: setOverview,
    onError: (err: Error) => {
      if ((err as ApiError).status === 403) setError("That PIN is not right. Please try again.");
      else if ((err as ApiError).status === 429) setError("Too many wrong tries. Please wait 15 minutes.");
      else setError("Couldn't load the overview. Please try again.");
    },
  });

  // No household PIN configured: open straight away.
  useEffect(() => {
    if (pinInfo && !pinInfo.required && !overview && !load.isPending) load.mutate("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinInfo]);

  if (!overview) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-4">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="text-lg">Parent overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {pinInfo?.required ? (
              <>
                <div>
                  <Label htmlFor="parent-pin">Parent PIN</Label>
                  <Input
                    id="parent-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value);
                      setError("");
                    }}
                    onKeyDown={(e) => e.key === "Enter" && load.mutate(pin)}
                    className="mt-1"
                  />
                </div>
                {error && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {error}
                  </p>
                )}
                <Button className="w-full" disabled={load.isPending || !pin.trim()} onClick={() => load.mutate(pin)}>
                  {load.isPending ? "Checking…" : "Show progress"}
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{error || "Loading…"}</p>
            )}
            <Link href="/" className="block text-center text-sm text-muted-foreground hover:text-foreground">
              Back to StudyBuddy
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-dvh overflow-y-auto bg-background">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-tight">Parent overview</h1>
          <Link href="/" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to StudyBuddy
          </Link>
        </div>

        {overview.length === 0 && <p className="text-muted-foreground">No student profiles yet.</p>}

        {overview.map((kid) => (
          <Card key={kid.user.id} className="mb-6">
            <CardHeader>
              <div className="flex items-baseline justify-between">
                <CardTitle className="text-lg">{kid.user.name}</CardTitle>
                <span className="text-sm text-muted-foreground">
                  {kid.user.grade === "K" ? "Kindergarten" : `Grade ${kid.user.grade}`}
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-muted p-3 text-center">
                  <div className="text-xl font-semibold">{kid.attemptsThisWeek}</div>
                  <div className="text-xs text-muted-foreground">questions this week</div>
                </div>
                <div className="rounded-xl bg-muted p-3 text-center">
                  <div className="text-xl font-semibold">{kid.chatsThisWeek}</div>
                  <div className="text-xs text-muted-foreground">chats this week</div>
                </div>
                <div className="rounded-xl bg-muted p-3 text-center">
                  <div className="text-xl font-semibold">{kid.totalAttempts}</div>
                  <div className="text-xs text-muted-foreground">questions all time</div>
                </div>
              </div>

              {kid.weakest.length > 0 && (
                <div>
                  <h3 className="mb-1 text-sm font-semibold text-[#8A6D1A]">Could use practice</h3>
                  <ul className="divide-y divide-border">
                    {kid.weakest.map((entry) => (
                      <TopicLine key={entry.solId} entry={entry} />
                    ))}
                  </ul>
                </div>
              )}

              {kid.strongest.length > 0 && (
                <div>
                  <h3 className="mb-1 text-sm font-semibold text-primary">Going strong</h3>
                  <ul className="divide-y divide-border">
                    {kid.strongest.map((entry) => (
                      <TopicLine key={entry.solId} entry={entry} />
                    ))}
                  </ul>
                </div>
              )}

              {kid.totalAttempts === 0 && (
                <p className="text-sm text-muted-foreground">
                  No SOL practice yet — results will show up here after the first questions.
                </p>
              )}

              {kid.decks.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold">Flashcards</h3>
                  {kid.decks.map((deck) => (
                    <div key={deck.title} className="mb-2">
                      <div className="mb-0.5 flex justify-between text-sm">
                        <span>
                          {deck.emoji} {deck.title}
                        </span>
                        <span className="text-muted-foreground">
                          {deck.mastered} of {deck.total} mastered
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.round((deck.mastered / Math.max(deck.total, 1)) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
