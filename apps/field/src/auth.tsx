import * as React from "react";
import * as SecureStore from "expo-secure-store";
import { api, type AuthedUser } from "./api";

const TOKEN_KEY = "rasid.accessToken";
const REFRESH_KEY = "rasid.refreshToken";
const USER_KEY = "rasid.user";

interface AuthState {
  token: string | null;
  user: AuthedUser | null;
  loading: boolean;
  login: (phone: string, pin: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Refresh the access token (used by the sync engine on 401). */
  refresh: () => Promise<void>;
  getToken: () => string | null;
}

const AuthContext = React.createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = React.useState<string | null>(null);
  const [user, setUser] = React.useState<AuthedUser | null>(null);
  const [loading, setLoading] = React.useState(true);
  const tokenRef = React.useRef<string | null>(null);
  tokenRef.current = token;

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

  const persist = React.useCallback(
    async (accessToken: string, refreshToken: string, u: AuthedUser) => {
      await SecureStore.setItemAsync(TOKEN_KEY, accessToken);
      await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
      await SecureStore.setItemAsync(USER_KEY, JSON.stringify(u));
      setToken(accessToken);
      setUser(u);
    },
    [],
  );

  const login = React.useCallback(
    async (phone: string, pin: string) => {
      const res = await api.fieldLogin(phone, pin);
      await persist(res.accessToken, res.refreshToken, res.user);
    },
    [persist],
  );

  const refresh = React.useCallback(async () => {
    const rt = await SecureStore.getItemAsync(REFRESH_KEY);
    if (!rt) throw new Error("no refresh token");
    const res = await api.refresh(rt);
    await persist(res.accessToken, res.refreshToken, res.user);
  }, [persist]);

  const logout = React.useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const value = React.useMemo<AuthState>(
    () => ({
      token,
      user,
      loading,
      login,
      logout,
      refresh,
      getToken: () => tokenRef.current,
    }),
    [token, user, loading, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
