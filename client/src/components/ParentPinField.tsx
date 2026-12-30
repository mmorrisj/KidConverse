import type { ApiError } from "@/lib/queryClient";
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * State for the parent PIN on a form. The server decides whether a PIN is
 * needed (PARENT_PIN) and always does the real check.
 */
export function useParentPin() {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const { data, isLoading } = useQuery<{ required: boolean }>({
    queryKey: ['/api/parent-pin'],
  });
  const required = data?.required ?? false;

  return {
    required,
    loading: isLoading,
    pin,
    error,
    setPin: (value: string) => {
      setPin(value);
      setError('');
    },
    /** Adds the PIN to a request body when one is needed. */
    withPin: <T extends object>(body: T) => (required ? { ...body, parentPin: pin } : body),
    /** Call before submitting. Returns false (and shows why) if the PIN is missing. */
    ready: () => {
      if (required && !pin.trim()) {
        setError('Ask a grown-up to type the parent PIN.');
        return false;
      }
      setError('');
      return true;
    },
    /**
     * Shows a PIN message for a failed request. Returns true if the failure
     * was about the PIN (apiRequest throws an ApiError with the HTTP status).
     */
    handleError: (err: Error) => {
      if ((err as ApiError).status === 403) {
        setError('That PIN is not right. Ask a grown-up to try again.');
        return true;
      }
      if ((err as ApiError).status === 429) {
        setError('Too many wrong tries. Please wait 15 minutes.');
        return true;
      }
      return false;
    },
  };
}

type ParentPin = ReturnType<typeof useParentPin>;

export function ParentPinField({ parentPin, help }: { parentPin: ParentPin; help: string }) {
  if (!parentPin.required) return null;
  return (
    <div className="space-y-2">
      <Label htmlFor="parent-pin" className={parentPin.error ? 'text-destructive' : undefined}>
        Parent PIN
      </Label>
      <Input
        id="parent-pin"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        value={parentPin.pin}
        onChange={(e) => parentPin.setPin(e.target.value)}
        aria-invalid={!!parentPin.error}
        aria-describedby="parent-pin-help"
      />
      <p id="parent-pin-help" className="text-sm text-muted-foreground">
        {help}
      </p>
      {parentPin.error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {parentPin.error}
        </p>
      )}
    </div>
  );
}
