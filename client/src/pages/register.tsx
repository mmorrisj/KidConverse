import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { insertUserSchema, type InsertUser } from '@shared/schema';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { gradeOptions } from '@/lib/grades';
import { ParentPinField, useParentPin } from '@/components/ParentPinField';

interface RegisterProps {
  onSuccess: (user: any) => void;
  onBack?: () => void;
}

export default function Register({ onSuccess, onBack }: RegisterProps) {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const queryClient = useQueryClient();
  const parentPin = useParentPin();

  const form = useForm<InsertUser>({
    resolver: zodResolver(insertUserSchema),
    defaultValues: {
      name: '',
      email: '',
      parentEmail: '',
      grade: '2',
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (userData: InsertUser) => {
      const response = await apiRequest('POST', '/api/users/register', parentPin.withPin(userData));
      return await response.json();
    },
    onSuccess: (user) => {
      toast({
        title: "Welcome to StudyBuddy!",
        description: `Hi ${user.name}! Let's start learning together.`,
      });
      // Invalidate users query to refresh the user list
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      onSuccess(user);
    },
    onError: (error: any) => {
      if (parentPin.handleError(error)) return;
      toast({
        title: "Registration Failed",
        description: error.message || "Please try again with different information.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (data: InsertUser) => {
    if (!parentPin.ready()) return;
    setIsLoading(true);
    try {
      await registerMutation.mutateAsync(data);
    } catch {
      // Already shown to the student by the mutation's onError.
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <div className="h-dvh overflow-y-auto bg-background px-4 py-6">
      <div className="mx-auto w-full max-w-md">
        {onBack && (
          <Button variant="ghost" onClick={onBack} className="-ml-3 mb-3 text-muted-foreground">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Back
          </Button>
        )}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h1 className="mb-1 text-xl font-semibold tracking-tight">New student</h1>
          <p className="text-sm text-muted-foreground">A few details so StudyBuddy can teach at the right level.</p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Your Name</FormLabel>
                  <FormControl>
                    <Input placeholder="What should I call you?" {...field} />
                  </FormControl>
                  <FormDescription>
                    This is how I'll greet you in our chats!
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email Address (optional)</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="your.email@example.com" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormDescription>
                    You can leave this empty — most kids don't have one!
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="parentEmail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Parent's Email Address</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="parent.email@example.com"
                      {...field}
                      value={field.value ?? ''}
                    />
                  </FormControl>
                  <FormDescription>
                    A grown-up gets a daily summary of what you studied.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="grade"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Your Grade</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select your grade" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {gradeOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    I'll match my explanations to your grade level.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <ParentPinField parentPin={parentPin} help="A grown-up needs to type their PIN to make a new account." />

            <Button type="submit" className="h-11 w-full" disabled={isLoading || parentPin.loading}>
              {isLoading ? "Creating your account..." : "Start learning"}
            </Button>
          </form>
        </Form>
      </div>
      </div>
    </div>
  );
}
