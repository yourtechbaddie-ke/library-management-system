import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AuthContext = createContext(null);

function readStoredAuth() {
  try {
    const token = localStorage.getItem('midnight-library-token');
    const storedUser = localStorage.getItem('midnight-library-user');
    let user = null;

    if (storedUser) {
      try {
        user = JSON.parse(storedUser);
      } catch {
        localStorage.removeItem('midnight-library-user');
      }
    }

    return { token, user };
  } catch {
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStoredAuth);

  const login = useCallback((accessToken, user = null) => {
    if (!accessToken) {
      throw new Error('A valid access token is required to sign in.');
    }

    try {
      localStorage.setItem('midnight-library-token', accessToken);
      if (user) {
        localStorage.setItem('midnight-library-user', JSON.stringify(user));
      } else {
        localStorage.removeItem('midnight-library-user');
      }
    } catch {
      throw new Error('Your browser could not save the sign-in session. Check its storage settings.');
    }

    setAuth({ token: accessToken, user });
  }, []);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem('midnight-library-token');
      localStorage.removeItem('midnight-library-user');
    } catch {
      // Keep the in-memory session cleared even when browser storage is unavailable.
    }

    setAuth({ token: null, user: null });
  }, []);

  const value = useMemo(() => ({
    token: auth.token,
    user: auth.user,
    isAuthenticated: Boolean(auth.token),
    login,
    logout,
  }), [auth, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}
