import { useEffect, useState } from 'react';
import { authService } from '../services/authService';

export function useAuth() {
  const [user, setUser] = useState(authService.currentUser);

  useEffect(() => {
    return authService.subscribe((nextUser) => setUser(nextUser));
  }, []);

  return {
    user,
    isAuthenticated: Boolean(user),
    role: user?.role || 'passenger',
    login: (email, password) => authService.login(email, password),
    register: (payload) => authService.register(payload),
    loginAsDemoRole: (role) => authService.loginAsDemoRole(role),
    logout: () => authService.logout(),
  };
}
