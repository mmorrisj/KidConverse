import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-muted-foreground" />
            <h1 className="text-xl font-semibold">We can't find that page</h1>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            That page isn't here. <a href="/" className="font-medium text-primary underline">Go back to StudyBuddy</a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
