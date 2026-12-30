import { Switch, Route, Redirect } from "wouter";
import { useState, useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import ChatPage from "@/pages/chat";
import Register from "@/pages/register";
import SOLAssessmentPage from "@/pages/sol-assessment";
import FlashcardsPage from "@/pages/flashcards";
import EditProfile from "@/pages/edit-profile";
import NotFound from "@/pages/not-found";
import ParentOverview from "@/pages/parent";
import VisualsGallery from "@/pages/visuals-gallery";
import { Button } from "@/components/ui/button";
import { UserSelector } from "@/components/UserSelector";
import { IdentityCheckDialog } from "@/components/IdentityCheckDialog";
import { markActive, useIdleCheck } from "@/lib/idle";
import type { User } from "@shared/schema";

function Router() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showRegister, setShowRegister] = useState(false);
  const [cannotConnect, setCannotConnect] = useState(false);

  useEffect(() => {
    // Check for stored user on app start
    const storedUserId = localStorage.getItem('studybuddy-user-id');
    if (storedUserId) {
      // Fetch user details to verify they still exist
      fetch(`/api/users/${storedUserId}`)
        .then(async res => {
          if (res.status === 404) {
            // The profile is gone. Any other failure keeps the student signed in.
            localStorage.removeItem('studybuddy-user-id');
            return;
          }
          if (!res.ok) throw new Error(`${res.status}`);
          setCurrentUser(await res.json());
        })
        .catch(() => setCannotConnect(true))
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
  }, []);

  // After a long quiet spell, ask whether the same student is still here.
  const idleCheck = useIdleCheck(currentUser !== null);

  const handleUserSelect = (user: User) => {
    markActive();
    setCurrentUser(user);
    localStorage.setItem('studybuddy-user-id', user.id);
  };

  const handleUserRegistered = (user: User) => {
    markActive();
    setCurrentUser(user);
    localStorage.setItem('studybuddy-user-id', user.id);
    setShowRegister(false);
    // Invalidate the users query to refresh the list
    queryClient.invalidateQueries({ queryKey: ['/api/users'] });
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('studybuddy-user-id');
    setShowRegister(false);
    // Invalidate queries to refresh data
    queryClient.invalidateQueries({ queryKey: ['/api/users'] });
    queryClient.invalidateQueries({ queryKey: ['/api/chats'] });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading StudyBuddy...</p>
        </div>
      </div>
    );
  }

  if (cannotConnect) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-6 text-center">
        <div>
          <h1 className="mb-1 text-2xl font-semibold tracking-tight">StudyBuddy isn't answering</h1>
          <p className="mb-6 text-muted-foreground">Check that you're on the home Wi-Fi, then try again.</p>
          <Button onClick={() => window.location.reload()}>Try again</Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <IdentityCheckDialog
        open={currentUser !== null && idleCheck.idle}
        title={currentUser ? `Are you still ${currentUser.name}?` : ""}
        yesLabel="Yes, that's me!"
        noLabel="No, switch student"
        onYes={idleCheck.confirm}
        onNo={handleLogout}
      />
    <Switch>
      <Route path="/">
        {currentUser ? (
          <ChatPage currentUser={currentUser} onLogout={handleLogout} />
        ) : showRegister ? (
          <Register 
            onSuccess={handleUserRegistered} 
            onBack={() => setShowRegister(false)}
          />
        ) : (
          <UserSelector 
            onUserSelect={handleUserSelect}
            onNewUser={() => setShowRegister(true)}
          />
        )}
      </Route>
      <Route path="/sol-assessment">
        {currentUser ? (
          <SOLAssessmentPage currentUser={currentUser} onLogout={handleLogout} />
        ) : showRegister ? (
          <Register 
            onSuccess={handleUserRegistered} 
            onBack={() => setShowRegister(false)}
          />
        ) : (
          <UserSelector 
            onUserSelect={handleUserSelect}
            onNewUser={() => setShowRegister(true)}
          />
        )}
      </Route>
      <Route path="/flashcards">
        {currentUser ? (
          <FlashcardsPage currentUser={currentUser} onLogout={handleLogout} />
        ) : (
          <Redirect to="/" />
        )}
      </Route>
      <Route path="/profile">
        {currentUser ? (
          <EditProfile currentUser={currentUser} onSaved={setCurrentUser} onLogout={handleLogout} />
        ) : (
          <Redirect to="/" />
        )}
      </Route>
      <Route path="/parent" component={ParentOverview} />
      {import.meta.env.DEV && <Route path="/visuals-gallery" component={VisualsGallery} />}
      <Route component={NotFound} />
    </Switch>
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
