import { createContext, useContext } from 'react';
import type { AdminUser } from '../shared/types';

const AdminSessionContext = createContext<AdminUser | null>(null);

export const AdminSessionProvider = AdminSessionContext.Provider;

export function useAdminUser(): AdminUser {
  const user = useContext(AdminSessionContext);
  if (!user) {
    throw new Error('Admin session is not available.');
  }
  return user;
}
