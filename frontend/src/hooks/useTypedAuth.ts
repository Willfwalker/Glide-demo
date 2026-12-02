import { useAuth } from '@/context/AuthContext';
import { AuthContextType } from '@/types/auth';

/**
 * A typed version of useAuth that provides proper TypeScript types
 * Use this instead of `useAuth() as any` for type safety
 */
export function useTypedAuth(): AuthContextType {
  return useAuth() as AuthContextType;
}
