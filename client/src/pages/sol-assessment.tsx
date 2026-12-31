import { useEffect, useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { HelpCircle, X } from "lucide-react";
import { MessageContent } from "@/components/MessageContent";
import { QuestionContent } from "@/components/QuestionContent";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { AppShell } from "@/components/AppShell";
import type { User, SolStandard, AssessmentItem, AssessmentAttempt } from "@shared/schema";

interface SOLAssessmentProps {
  currentUser: User;
  onLogout: () => void;
}

type ItemType = "MCQ" | "FIB" | "CR";

interface MCQChoice {
  id: string;
  text: string;
  is_correct: boolean;
}

interface MCQPayload {
  choices: MCQChoice[];
  rationale: Record<string, string>;
}

interface FIBPayload {
  answer_key: {
    expected: string;
    alt_equivalents?: string[];
    format?: string;
  };
  tolerance?: number;
  units?: string;
}

interface CRPayload {
  expected_ideas: string[];
  rubric: Array<{
    dimension: string;
    scale: string;
  }>;
}

const SUBJECTS = [
  { value: "mathematics", label: "Math" },
  { value: "science", label: "Science" },
  { value: "english", label: "English" },
  { value: "history", label: "History" },
];

interface MasteryEntry {
  ewma: number;
  count: number;
  lastAttempt: string;
}

// How a topic card labels the student's progress on that standard.
function masteryBadge(entry?: MasteryEntry): { label: string; className: string } {
  if (!entry || entry.count === 0) {
    return { label: "New", className: "bg-muted text-muted-foreground" };
  }
  if (entry.ewma >= 0.8) {
    return { label: "Strong", className: "bg-accent text-primary" };
  }
  return { label: "Practicing", className: "border border-[#EBD9A7] bg-[#FDF6E3] text-[#8A6D1A]" };
}

interface HelpTurn {
  role: "user" | "assistant";
  content: string;
}

// Inline helper under a quiz question: the student can ask what they don't
// understand or request a quick lesson. It is a real StudyBuddy chat under
// the hood (moderated both ways, visible in Recent chats and the parent
// summary); the question is sent as context so the tutor explains the idea
// without giving the answer away.
function QuestionHelp({
  currentUser,
  item,
  standardDescription,
}: {
  currentUser: User;
  item: AssessmentItem;
  standardDescription?: string;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<HelpTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [streamText, setStreamText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const chatIdRef = useRef<string | null>(null);

  const topic = standardDescription ?? "a quiz question";

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || isStreaming) return;
    setIsStreaming(true);
    setStreamText("");
    setTurns((prev) => [...prev, { role: "user", content }]);
    try {
      if (!chatIdRef.current) {
        const title = `Quiz help: ${topic.length > 40 ? `${topic.slice(0, 37)}...` : topic}`;
        const chatResponse = await apiRequest("POST", "/api/chats", {
          title,
          userId: currentUser.id,
        });
        if (!chatResponse.ok) throw new Error("Couldn't start the helper");
        chatIdRef.current = (await chatResponse.json()).id;
      }

      const context = `${standardDescription ? `Topic (Virginia SOL standard): ${standardDescription}\n` : ""}Quiz question the student is looking at: ${item.stem}`;
      const response = await fetch(`/api/chats/${chatIdRef.current}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, context }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to send");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response stream");
      const decoder = new TextDecoder();
      let full = "";
      let buffered = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffered += decoder.decode(value, { stream: true });
        const lines = buffered.split("\n");
        buffered = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.type === "aiChunk") {
              full += data.chunk;
              setStreamText(full);
            } else if (data.type === "complete") {
              // The saved reply; differs from what streamed if moderation replaced it.
              full = data.aiMessage.content;
            } else if (data.type === "error") {
              throw new Error(data.message);
            }
          } catch (e) {
            if (e instanceof SyntaxError) continue; // partial/malformed SSE line
            throw e;
          }
        }
      }
      if (!full) throw new Error("StudyBuddy didn't answer. Please try again!");
      setTurns((prev) => [...prev, { role: "assistant", content: full }]);
      queryClient.invalidateQueries({ queryKey: ["/api/chats"] });
    } catch (error) {
      // Give the student their words back to retry.
      setTurns((prev) => (prev[prev.length - 1]?.role === "user" ? prev.slice(0, -1) : prev));
      setDraft(content);
      toast({
        title: "StudyBuddy had a hiccup",
        description: error instanceof Error ? error.message : "Please try again!",
        variant: "destructive",
      });
    } finally {
      setStreamText("");
      setIsStreaming(false);
    }
  };

  if (!open) {
    return (
      <div className="mt-4 border-t border-border pt-3">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
          <HelpCircle className="mr-1.5 h-4 w-4" />
          Need help with this?
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-3 rounded-xl border border-border bg-muted p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">
          StudyBuddy helper <span className="font-normal text-muted-foreground">— I'll explain, but the answer is yours to find!</span>
        </p>
        <button
          type="button"
          aria-label="Close helper"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-card"
          onClick={() => setOpen(false)}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {turns.map((turn, i) =>
        turn.role === "user" ? (
          <p key={i} className="ml-8 rounded-xl border border-border bg-card px-3 py-2 text-sm">
            {turn.content}
          </p>
        ) : (
          <MessageContent key={i} content={turn.content} className="text-sm leading-relaxed" />
        ),
      )}

      {isStreaming &&
        (streamText ? (
          <MessageContent streaming content={streamText} className="text-sm leading-relaxed" />
        ) : (
          <p className="animate-pulse text-sm text-muted-foreground">Thinking…</p>
        ))}

      {turns.length === 0 && !isStreaming && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => send("Can you give me a quick lesson about this topic? I want to understand it before I answer.")}
        >
          Give me a quick lesson
        </Button>
      )}

      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              setDraft("");
              send(draft);
            }
          }}
          placeholder="Ask about anything you don't understand"
          disabled={isStreaming}
        />
        <Button
          size="sm"
          className="h-10"
          disabled={isStreaming || !draft.trim()}
          onClick={() => {
            setDraft("");
            send(draft);
          }}
        >
          Ask
        </Button>
      </div>
    </div>
  );
}

function groupByStrand(standards: SolStandard[]): Array<[string, SolStandard[]]> {
  const map = new Map<string, SolStandard[]>();
  for (const standard of standards) {
    const list = map.get(standard.strand) ?? [];
    list.push(standard);
    map.set(standard.strand, list);
  }
  return Array.from(map.entries());
}

export default function SOLAssessment({ currentUser, onLogout }: SOLAssessmentProps) {
  const { toast } = useToast();
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [selectedStandard, setSelectedStandard] = useState<string>("");
  const [selectedItemType, setSelectedItemType] = useState<ItemType>("MCQ");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("medium");
  const [numberOfQuestions, setNumberOfQuestions] = useState<number>(5);
  // A missed question is retried on its own, whatever set size is chosen.
  const [isReview, setIsReview] = useState(false);
  const setSize = isReview ? 1 : numberOfQuestions;
  const [showOptions, setShowOptions] = useState(false);
  const [currentItem, setCurrentItem] = useState<AssessmentItem | null>(null);
  const [userResponse, setUserResponse] = useState<string>("");
  const [showResults, setShowResults] = useState(false);
  const [attemptResult, setAttemptResult] = useState<any>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [questionQueue, setQuestionQueue] = useState<AssessmentItem[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [completedAttempts, setCompletedAttempts] = useState<any[]>([]);

  // Coming back from a question, start at the top, where the summary is.
  const pageRef = useRef<HTMLDivElement>(null);
  const answering = currentItem !== null;
  useEffect(() => {
    if (pageRef.current) pageRef.current.scrollTop = 0;
  }, [answering]);

  // Fetch SOL standards for selected subject and grade
  const { data: standards = [] } = useQuery<SolStandard[]>({
    queryKey: ["/api/sol/standards", { subject: selectedSubject, grade: currentUser.grade }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedSubject) params.append('subject', selectedSubject);
      if (currentUser.grade) params.append('grade', currentUser.grade);
      
      const response = await fetch(`/api/sol/standards?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Failed to fetch standards');
      }
      return response.json();
    },
  });

  // Per-standard progress for the topic cards (EWMA of recent attempt scores)
  const { data: mastery = {} } = useQuery<Record<string, MasteryEntry>>({
    queryKey: ["/api/sol/mastery", currentUser.id],
    queryFn: async () => {
      const response = await fetch(`/api/sol/mastery/${currentUser.id}`);
      if (!response.ok) throw new Error("Failed to fetch mastery data");
      return response.json();
    },
  });

  // Spaced repetition: previously missed questions that are due for another try
  const { data: reviewQueue = [] } = useQuery<Array<{ item: AssessmentItem; lastAttemptAt: string; solId: string }>>({
    queryKey: ["/api/sol/review-queue", currentUser.id],
    queryFn: async () => {
      const response = await fetch(`/api/sol/review-queue/${currentUser.id}`);
      if (!response.ok) throw new Error('Failed to fetch review queue');
      return response.json();
    },
  });

  const handleStartReview = () => {
    if (reviewQueue.length === 0) return;
    setQuestionQueue([]);
    setCurrentQuestionIndex(0);
    setCompletedAttempts([]);
    setIsReview(true);
    setCurrentItem(reviewQueue[0].item);
    setStartTime(new Date());
    setUserResponse("");
    setShowResults(false);
    setAttemptResult(null);
  };

  // Generate assessment item mutation
  const generateItemMutation = useMutation({
    mutationFn: async (params: {
      standardId: string;
      itemType: ItemType;
      difficulty: string;
    }) => {
      const response = await apiRequest("POST", "/api/sol/generate-item", {
        ...params,
        userId: currentUser.id,
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to generate assessment item");
      }
      return response.json();
    },
    onSuccess: (data) => {
      setQuestionQueue(prev => [...prev, data]);
      setCurrentItem(data);
      setStartTime(new Date());
      setUserResponse("");
      setShowResults(false);
      setAttemptResult(null);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to generate question",
        variant: "destructive",
      });
    },
  });

  // Submit response mutation
  const submitResponseMutation = useMutation({
    mutationFn: async (params: {
      itemId: string;
      userResponse: string;
      durationSeconds: number;
    }) => {
      const response = await apiRequest("POST", "/api/sol/submit-attempt", {
        userId: currentUser.id,
        itemId: params.itemId,
        response: params.userResponse,
        timeSpent: params.durationSeconds,
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to submit response");
      }
      return response.json();
    },
    onSuccess: (data) => {
      setAttemptResult(data);
      setShowResults(true);
      setCompletedAttempts(prev => [...prev, data]);
      queryClient.invalidateQueries({ queryKey: ["/api/sol/mastery", currentUser.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/sol/review-queue", currentUser.id] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to submit answer",
        variant: "destructive",
      });
    },
  });

  // Tapping a topic card starts a question set right away with the current options.
  const handlePickTopic = (standardId: string) => {
    if (generateItemMutation.isPending) return;
    setSelectedStandard(standardId);
    setIsReview(false);

    // Reset state for new question set
    setQuestionQueue([]);
    setCurrentQuestionIndex(0);
    setCompletedAttempts([]);
    setCurrentItem(null);
    setUserResponse("");
    setShowResults(false);

    // Generate first question
    generateItemMutation.mutate({
      standardId,
      itemType: selectedItemType,
      difficulty: selectedDifficulty,
    });
  };

  const handleSubmitResponse = () => {
    if (!currentItem || !userResponse.trim()) {
      toast({
        title: "Error",
        description: "Please provide an answer",
        variant: "destructive",
      });
      return;
    }

    const duration = startTime ? (Date.now() - startTime.getTime()) / 1000 : 0;
    
    submitResponseMutation.mutate({
      itemId: currentItem.id,
      userResponse: userResponse.trim(),
      durationSeconds: duration,
    });
  };

  const handleNewQuestion = () => {
    const nextIndex = currentQuestionIndex + 1;
    
    if (nextIndex < setSize && nextIndex < questionQueue.length) {
      // Show next question from queue
      setCurrentQuestionIndex(nextIndex);
      setCurrentItem(questionQueue[nextIndex]);
      setUserResponse("");
      setShowResults(false);
      setAttemptResult(null);
      setStartTime(new Date());
    } else if (nextIndex < setSize) {
      // Generate next question. The graded one stays on screen until it is
      // ready (onSuccess clears it), so it never looks unanswered again.
      generateItemMutation.mutate(
        {
          standardId: selectedStandard,
          itemType: selectedItemType,
          difficulty: selectedDifficulty,
        },
        { onSuccess: () => setCurrentQuestionIndex(nextIndex) },
      );
    } else {
      // Completed all questions - show summary or reset
      if (completedAttempts.length > 1) {
        setCurrentItem(null);
        setShowResults(false);
        setAttemptResult(null);
        setStartTime(null);
      } else {
        // Reset for new set
        setCurrentItem(null);
        setUserResponse("");
        setShowResults(false);
        setAttemptResult(null);
        setStartTime(null);
        setQuestionQueue([]);
        setCurrentQuestionIndex(0);
        setCompletedAttempts([]);
      }
    }
  };

  // Leave a set early. Two or more graded questions still get their summary.
  const handleEndSet = () => {
    setCurrentItem(null);
    setUserResponse("");
    setShowResults(false);
    setAttemptResult(null);
    setStartTime(null);
    setQuestionQueue([]);
    setCurrentQuestionIndex(0);
  };

  const renderQuestionContent = () => {
    if (!currentItem) return null;

    const payload = currentItem.payload as any;

    // An MCQ answer is stored as a letter; the student should read the
    // option's words, not "A". FIB and CR answers are already words.
    const answerText = (answer: string) =>
      currentItem.itemType === "MCQ"
        ? (payload.options?.[answer.charCodeAt(0) - 65] ?? answer)
        : answer;

    return (
      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CardTitle className="font-serif text-lg">Question</CardTitle>
              {setSize > 1 && (
                <Badge variant="secondary">
                  {currentQuestionIndex + 1} of {setSize}
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={handleEndSet} disabled={generateItemMutation.isPending || submitResponseMutation.isPending}>
              End practice
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <p className="mb-2 text-sm text-muted-foreground">
              {standards.find((s) => s.id === currentItem.solId)?.description ?? `Standard ${currentItem.solId}`}
            </p>
            <QuestionContent content={currentItem.stem} className="text-base leading-relaxed" />
          </div>

          {!showResults && (
            <div className="space-y-4">
              {currentItem.itemType === "MCQ" && (
                <RadioGroup value={userResponse} onValueChange={setUserResponse} className="gap-2">
                  {payload.options?.map((option: string, index: number) => {
                    const optionLetter = String.fromCharCode(65 + index); // A, B, C, D
                    return (
                      <Label
                        key={optionLetter}
                        htmlFor={optionLetter}
                        className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[15px] font-normal leading-snug transition-colors ${
                          userResponse === optionLetter
                            ? "border-primary bg-accent"
                            : "border-border hover:border-[#9C988C]"
                        }`}
                      >
                        <RadioGroupItem value={optionLetter} id={optionLetter} />
                        <QuestionContent content={option} className="rich-compact flex-1" />
                      </Label>
                    );
                  })}
                </RadioGroup>
              )}

              {currentItem.itemType === "FIB" && (
                <div>
                  <Label htmlFor="fib-answer">Your Answer:</Label>
                  <Input
                    id="fib-answer"
                    value={userResponse}
                    onChange={(e) => setUserResponse(e.target.value)}
                    placeholder="Enter your answer"
                    className="mt-1"
                  />
                  {(payload as FIBPayload).units && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      Include units: {(payload as FIBPayload).units}
                    </p>
                  )}
                </div>
              )}

              {currentItem.itemType === "CR" && (
                <div>
                  <Label htmlFor="cr-response">Your Response:</Label>
                  <Textarea
                    id="cr-response"
                    value={userResponse}
                    onChange={(e) => setUserResponse(e.target.value)}
                    placeholder="Write your complete response here"
                    className="mt-1 min-h-[120px]"
                  />
                </div>
              )}

              <Button
                onClick={handleSubmitResponse}
                disabled={!userResponse.trim() || submitResponseMutation.isPending}
                className="w-full"
              >
                {submitResponseMutation.isPending ? "Submitting..." : "Submit Answer"}
              </Button>
            </div>
          )}

          {showResults && attemptResult && (
            <div className="space-y-4 rounded-xl bg-muted p-4">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold">Results</h4>
                <Badge variant={attemptResult.is_correct ? "default" : "secondary"}>
                  {attemptResult.is_correct ? "Correct" : "Incorrect"}
                </Badge>
              </div>
              
              <div className="space-y-1.5">
                <div className="flex gap-1.5">
                  <strong className="shrink-0">Your answer:</strong>
                  <QuestionContent content={answerText(userResponse)} className="rich-compact flex-1" />
                </div>
                {!attemptResult.is_correct && attemptResult.correct_answer && (
                  <div className="flex gap-1.5">
                    <strong className="shrink-0">Right answer:</strong>
                    <QuestionContent
                      content={answerText(attemptResult.correct_answer)}
                      className="rich-compact flex-1"
                    />
                  </div>
                )}
                <p><strong>Score:</strong> {attemptResult.score}/{attemptResult.max_score}</p>
              </div>

              {attemptResult.feedback && (
                <div className="rounded-lg border-l-4 border-primary bg-card p-3">
                  <QuestionContent content={attemptResult.feedback} className="rich-compact text-sm" />
                </div>
              )}

              <div className="flex gap-2">
                {currentQuestionIndex + 1 < setSize ? (
                  <Button onClick={handleNewQuestion} disabled={generateItemMutation.isPending} className="flex-1">
                    {generateItemMutation.isPending
                      ? "Making your next question…"
                      : `Next Question (${currentQuestionIndex + 2} of ${setSize})`}
                  </Button>
                ) : (
                  <Button onClick={handleNewQuestion} variant="outline" className="flex-1">
                    {completedAttempts.length > 1 ? "View Summary" : "Try Another Set"}
                  </Button>
                )}
              </div>
            </div>
          )}

          <QuestionHelp
            key={currentItem.id}
            currentUser={currentUser}
            item={currentItem}
            standardDescription={standards.find((s) => s.id === currentItem.solId)?.description}
          />
        </CardContent>
      </Card>
    );
  };

  return (
    <AppShell currentUser={currentUser} onLogout={onLogout} title="SOL practice">
      <div ref={pageRef} className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-8">
          <h1 className="mb-1 font-serif text-2xl font-semibold tracking-tight">SOL practice</h1>
          <p className="text-muted-foreground">
            Virginia Standards of Learning questions for {currentUser.name}, grade {currentUser.grade}.
          </p>
        </div>

        {/* First on the page: below the long topic list nobody would see it. */}
        {!currentItem && !generateItemMutation.isPending && completedAttempts.length > 1 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg">How you did</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                  <div className="rounded-xl bg-muted p-4 text-center">
                    <div className="text-2xl font-semibold">
                      {completedAttempts.filter(a => a.is_correct).length}
                    </div>
                    <div className="text-sm text-muted-foreground">Correct</div>
                  </div>
                  <div className="rounded-xl bg-muted p-4 text-center">
                    <div className="text-2xl font-semibold">
                      {completedAttempts.length}
                    </div>
                    <div className="text-sm text-muted-foreground">Total</div>
                  </div>
                  <div className="rounded-xl bg-accent p-4 text-center">
                    <div className="text-2xl font-semibold text-primary">
                      {Math.round((completedAttempts.filter(a => a.is_correct).length / completedAttempts.length) * 100)}%
                    </div>
                    <div className="text-sm text-primary">Score</div>
                  </div>
                </div>
                
                <Button 
                  onClick={() => {
                    setQuestionQueue([]);
                    setCurrentQuestionIndex(0);
                    setCompletedAttempts([]);
                  }} 
                  className="w-full"
                >
                  Done
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {!currentItem && reviewQueue.length > 0 && (
          <Card className="mb-6 border-[#EBD9A7] bg-[#FDF6E3]">
            <CardHeader>
              <CardTitle className="text-lg">Practice what you missed</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-foreground">
                You have {reviewQueue.length} question{reviewQueue.length > 1 ? 's' : ''} from
                before ready for another try. Coming back to tricky questions is one of the
                best ways to make learning stick!
              </p>
              <Button onClick={handleStartReview} className="w-full">
                Try {reviewQueue.length > 1 ? 'One' : 'It'} Again Now
              </Button>
            </CardContent>
          </Card>
        )}

        {!currentItem && (
          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-lg">Pick a topic to practice</CardTitle>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowOptions((v) => !v)}
                  aria-expanded={showOptions}
                >
                  Options {showOptions ? "▴" : "▾"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {showOptions && (
                <div className="grid grid-cols-1 gap-4 rounded-xl bg-muted p-4 sm:grid-cols-3">
                  <div>
                    <Label>Question Type</Label>
                    <Select value={selectedItemType} onValueChange={(value) => setSelectedItemType(value as ItemType)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MCQ">Multiple Choice</SelectItem>
                        <SelectItem value="FIB">Fill in the Blank</SelectItem>
                        <SelectItem value="CR">Written Answer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Difficulty</Label>
                    <Select value={selectedDifficulty} onValueChange={setSelectedDifficulty}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="easy">Easy</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="hard">Hard</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Questions</Label>
                    <Select value={numberOfQuestions.toString()} onValueChange={(value) => setNumberOfQuestions(parseInt(value))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 Question</SelectItem>
                        <SelectItem value="2">2 Questions</SelectItem>
                        <SelectItem value="3">3 Questions</SelectItem>
                        <SelectItem value="5">5 Questions</SelectItem>
                        <SelectItem value="10">10 Questions</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2" role="group" aria-label="Subject">
                {SUBJECTS.map((subject) => {
                  const active = selectedSubject === subject.value;
                  return (
                    <button
                      type="button"
                      key={subject.value}
                      onClick={() => {
                        setSelectedSubject(subject.value);
                        setSelectedStandard("");
                      }}
                      aria-pressed={active}
                      className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "border-primary bg-accent text-primary"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      {subject.label}
                    </button>
                  );
                })}
              </div>

              {!selectedSubject && (
                <p className="text-sm text-muted-foreground">
                  Choose a subject to see your topics. The tag on each card shows how you're doing.
                </p>
              )}

              {selectedSubject && standards.length === 0 && (
                <p className="rounded-xl border border-border px-4 py-3 text-sm text-muted-foreground">
                  No topics available for Grade {currentUser.grade} yet.
                </p>
              )}

              {selectedSubject &&
                groupByStrand(standards).map(([strand, strandStandards]) => (
                  <div key={strand}>
                    <h3 className="mb-2 mt-2 text-sm font-semibold text-muted-foreground">{strand}</h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {strandStandards.map((standard) => {
                        const badge = masteryBadge(mastery[standard.id]);
                        const isGenerating =
                          generateItemMutation.isPending && selectedStandard === standard.id;
                        return (
                          <button
                            type="button"
                            key={standard.id}
                            onClick={() => handlePickTopic(standard.id)}
                            disabled={generateItemMutation.isPending}
                            className="flex w-full flex-col gap-2 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary disabled:opacity-60"
                          >
                            <span className="text-sm leading-snug">{standard.description}</span>
                            <span className="flex items-center gap-2">
                              <span className={`rounded-full px-2 py-0.5 text-xs ${badge.className}`}>
                                {isGenerating ? "Making your question…" : badge.label}
                              </span>
                              <span className="text-xs text-muted-foreground">{standard.id}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </CardContent>
          </Card>
        )}

        {renderQuestionContent()}
        </div>
      </div>
    </AppShell>
  );
}
