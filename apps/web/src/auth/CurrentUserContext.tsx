import type { CurrentUser } from '@crm/shared';
import { createContext, useContext, type ReactNode } from 'react';

const CurrentUserContext = createContext<CurrentUser | null>(null);

type CurrentUserProviderProps = {
  user: CurrentUser;
  children: ReactNode;
};

/** Makes the logged-in user available to the whole app. */
export const CurrentUserProvider = ({ user, children }: CurrentUserProviderProps) => (
  <CurrentUserContext.Provider value={user}>{children}</CurrentUserContext.Provider>
);

/** The logged-in user. Throws when used outside CurrentUserProvider. */
export const useCurrentUser = (): CurrentUser => {
  const user = useContext(CurrentUserContext);
  if (!user) {
    throw new Error('useCurrentUser must be used inside CurrentUserProvider');
  }
  return user;
};
