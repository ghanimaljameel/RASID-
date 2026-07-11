import * as React from "react";
import * as SecureStore from "expo-secure-store";
import { api, type AuthedUser } from "./api";

const TOKEN_KEY = "rasid.accessToken";
const USER_KEY = "rasid.user";

interface AuthState {
  token: string | null;
  user: AuthedUser | null;
  loading: boolean;
  login: (phone: string, pin: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = React.useState<string | null>(null);
  const [user, setUser] = React.useState<AuthedUser | null>(null);
  const [loading, setLoading] = React.useState(true);

  // Restore a cached session so the app works after first login (spec §7).
  React.useEffect(() => {
    (async () => {
      try {
        const [t, u] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_KEY),
          SecureStore.getItemAsync(USER_KEY),
        ]);
        if (t) setToken(t);
        if (u) setUser(JSON.parse(u) as AuthedUser);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = React.useCallback(async (phone: string, pin: string) => {
    const res = await api.fieldLogin(phone, pin);
    await SecureStore.setItemAsync(TOKEN_KEY, res.accessToken);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(res.user));
    setToken(res.accessToken);
    setUser(res.user);
  }, []);

  const logout = React.useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const value = React.useMemo(
    () => ({ token, user, loading, login, logout }),
    [token, user, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
