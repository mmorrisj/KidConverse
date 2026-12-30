import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { BookOpen, Calculator, FlaskConical, History, Heart, Brain } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Chat, User } from "@shared/schema";
import type { QUIZ_TOPICS } from "@shared/quiz";

interface QuizSelectorProps {
  currentUser: User;
  disabled?: boolean;
  /** Called with the new chat, which already holds the tutor's question. */
  onQuizStarted: (chat: Chat) => void;
}

const quizTopics: {
  id: string;
  name: (typeof QUIZ_TOPICS)[number];
  icon: typeof Calculator;
  description: string;
  color: string;
}[] = [
  {
    id: "math",
    name: "Math",
    icon: Calculator,
    description: "Practice arithmetic, geometry, and problem solving",
    color: "#0B7285"
  },
  {
    id: "science",
    name: "Science",
    icon: FlaskConical,
    description: "Explore biology, chemistry, physics, and earth science",
    color: "#2B8A3E"
  },
  {
    id: "language_arts",
    name: "Language Arts",
    icon: BookOpen,
    description: "Reading comprehension, grammar, and writing skills",
    color: "#1D3557"
  },
  {
    id: "history",
    name: "History",
    icon: History,
    description: "Learn about past events, cultures, and civilizations",
    color: "#E67700"
  },
  {
    id: "health",
    name: "Health",
    icon: Heart,
    description: "Nutrition, safety, and healthy living habits",
    color: "#C2255C"
  }
];

export default function QuizSelector({ currentUser, disabled, onQuizStarted }: QuizSelectorProps) {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState<string | null>(null);
  const { toast } = useToast();

  const startQuiz = async (topicId: string, topicName: string) => {
    if (isLoading) return;
    setIsLoading(topicId);
    try {
      const response = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topicName, userId: currentUser.id }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message);
      setOpen(false);
      onQuizStarted(body as Chat);
    } catch (error) {
      console.error('Error starting quiz:', error);
      toast({
        title: "Couldn't start the quiz",
        description: (error instanceof Error && error.message) || "Please try again!",
        variant: "destructive",
      });
    } finally {
      setIsLoading(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          disabled={disabled}
          className="h-11 rounded-full px-2 font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:px-3"
        >
          <Brain className="mr-1.5 !h-5 !w-5" />
          Pop Quiz
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Brain className="h-5 w-5 text-primary" />
            <span>Pick a quiz topic</span>
          </DialogTitle>
        </DialogHeader>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
          {quizTopics.map((topic) => {
            const Icon = topic.icon;
            const isGenerating = isLoading === topic.id;
            
            return (
              <Card 
                key={topic.id}
                className="cursor-pointer border-t-2 shadow-none transition-colors hover:border-[#9C988C]"
                style={{ borderTopColor: topic.color }}
                onClick={() => startQuiz(topic.id, topic.name)}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center space-x-3 text-lg">
                    <div className="rounded-lg bg-accent p-2 text-primary">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-serif">{topic.name}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-muted-foreground text-sm mb-3">{topic.description}</p>
                  <Button 
                    className="w-full" 
                    variant={isGenerating ? "secondary" : "default"}
                    disabled={isLoading !== null}
                  >
                    {isGenerating ? (
                      <div className="flex items-center space-x-2">
                        <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                        <span>Generating...</span>
                      </div>
                    ) : (
                      `Start ${topic.name} Quiz`
                    )}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
        
        <DialogDescription className="mt-4 text-sm text-muted-foreground">
          Questions are written for {currentUser.grade === "K" ? "kindergarten" : `grade ${currentUser.grade}`}.
        </DialogDescription>
      </DialogContent>
    </Dialog>
  );
}