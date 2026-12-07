import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { updateUserSchema, MAX_STUDENT_AGE, type UpdateUser, type User } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { gradeOptions } from '@/lib/grades';
import { Navigation } from '@/components/Navigation';

interface EditProfileProps {
  currentUser: User;
  onSaved: (user: User) => void;
  onLogout: () => void;
}

export default function EditProfile({ currentUser, onSaved, onLogout }: EditProfileProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const { data: pinInfo, isLoading: pinInfoLoading } = useQuery<{ required: boolean }>({
    queryKey: ['/api/parent-pin'],
  });
  const pinRequired = pinInfo?.required ?? false;

  const form = useForm<UpdateUser>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: {
      name: currentUser.name,
      parentEmail: currentUser.parentEmail ?? '',
      age: currentUser.age,
      grade: currentUser.grade as UpdateUser['grade'],
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (changes: UpdateUser): Promise<User> => {
      const body = pinRequired ? { ...changes, parentPin: pin } : changes;
      const response = await apiRequest('PATCH', `/api/users/${currentUser.id}`, body);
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
      // apiRequest errors start with the HTTP status, e.g. "403: {...}".
      if (error.message.startsWith('403')) {
        setPinError('That PIN is not right. Ask a grown-up to try again.');
        return;
      }
      if (error.message.startsWith('429')) {
        setPinError('Too many wrong tries. Please wait 15 minutes.');
        return;
      }
      toast({
        title: "Couldn't save your profile",
        description: 'Please check the form and try again.',
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: UpdateUser) => {
    if (pinRequired && !pin.trim()) {
      setPinError('Ask a grown-up to type the parent PIN.');
      return;
    }
    setPinError('');
    saveMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-chat-bg">
      <Navigation currentUser={currentUser} onLogout={onLogout} />
      <div className="flex justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg p-8 mt-4">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">Edit Profile</h1>
          <p className="text-gray-600 mb-6">Update this when you move up a grade.</p>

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
                name="age"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Your Age</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="5"
                        max={MAX_STUDENT_AGE}
                        {...field}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                      />
                    </FormControl>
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

              {pinRequired && (
                <div className="space-y-2">
                  <Label htmlFor="parent-pin" className={pinError ? 'text-destructive' : undefined}>
                    Parent PIN
                  </Label>
                  <Input
                    id="parent-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value);
                      setPinError('');
                    }}
                    aria-invalid={!!pinError}
                    aria-describedby="parent-pin-help"
                  />
                  <p id="parent-pin-help" className="text-sm text-muted-foreground">
                    A grown-up needs to type their PIN to save changes.
                  </p>
                  {pinError && (
                    <p role="alert" className="text-sm font-medium text-destructive">
                      {pinError}
                    </p>
                  )}
                </div>
              )}

              <div className="flex gap-3">
                <Button type="button" variant="outline" className="flex-1" onClick={() => navigate('/')}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1 bg-study-blue hover:bg-blue-600 text-white"
                  disabled={saveMutation.isPending || pinInfoLoading}
                >
                  {saveMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </div>
    </div>
  );
}
