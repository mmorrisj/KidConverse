import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { updateUserSchema, type UpdateUser, type User } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { gradeOptions } from '@/lib/grades';
import { AppShell } from '@/components/AppShell';
import { ParentPinField, useParentPin } from '@/components/ParentPinField';

interface EditProfileProps {
  currentUser: User;
  onSaved: (user: User) => void;
  onLogout: () => void;
}

export default function EditProfile({ currentUser, onSaved, onLogout }: EditProfileProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const parentPin = useParentPin();

  const form = useForm<UpdateUser>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      name: currentUser.name,
      parentEmail: currentUser.parentEmail ?? '',
      grade: currentUser.grade as UpdateUser['grade'],
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (changes: UpdateUser): Promise<User> => {
      const response = await apiRequest('PATCH', `/api/users/${currentUser.id}`, parentPin.withPin(changes));
      return await response.json();
    },
    onSuccess: (user) => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/sol/standards'] });
      onSaved(user);
      toast({ title: 'Profile saved', description: `You're all set, ${user.name}!` });
      navigate('/');
    },
    onError: (error: Error) => {
      if (parentPin.handleError(error)) return;
      toast({
        title: "Couldn't save your profile",
        description: 'Please check the form and try again.',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: UpdateUser) => {
    if (!parentPin.ready()) return;
    saveMutation.mutate(data);
  };

  return (
    <AppShell currentUser={currentUser} onLogout={onLogout} title="Edit Profile">
      <div className="flex flex-1 justify-center overflow-y-auto px-4 py-8 sm:py-12">
        <div className="h-fit w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <h1 className="mb-1 text-xl font-semibold tracking-tight">Edit Profile</h1>
          <p className="mb-6 text-sm text-muted-foreground">Update this when you move up a grade.</p>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Your Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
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
                      I'll match my explanations and practice to your grade.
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
                      <Input type="email" placeholder="parent.email@example.com" {...field} value={field.value ?? ''} />
                    </FormControl>
                    <FormDescription>
                      A grown-up gets a daily summary of what you studied.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <ParentPinField parentPin={parentPin} help="A grown-up needs to type their PIN to save changes." />

              <div className="flex gap-3">
                <Button type="button" variant="outline" className="flex-1" onClick={() => navigate('/')}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1"
                  disabled={saveMutation.isPending || parentPin.loading}
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </div>
    </AppShell>
  );
}
