import type { Session, SupabaseClient, User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useOnlineStatus } from "../../app/useOnlineStatus";
import { getSupabaseClient } from "../../storage/adapters/supabase/supabaseClient";

const LAST_USER_STORAGE_KEY = "popote_last_auth_user";

interface CachedAuthUser {
  id: string;
  email: string;
}

function readCachedAuthUser(): CachedAuthUser | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LAST_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedAuthUser>;
    if (typeof parsed.id !== "string" || !parsed.id) return null;
    return {
      id: parsed.id,
      email: typeof parsed.email === "string" ? parsed.email : "",
    };
  } catch {
    return null;
  }
}

function writeCachedAuthUser(user: User | null): void {
  try {
    if (typeof localStorage === "undefined") return;
    if (!user) {
      localStorage.removeItem(LAST_USER_STORAGE_KEY);
      return;
    }
    const payload: CachedAuthUser = { id: user.id, email: user.email ?? "" };
    localStorage.setItem(LAST_USER_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

interface AuthContextValue {
  client: SupabaseClient | null;
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  isAuthRequired: boolean;
  isLoading: boolean;
  sendOtpCode: (email: string) => Promise<void>;
  verifyOtpCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("signups not allowed") || lower.includes("signup")) {
    return "Cet email n'est pas autorisé sur cette instance privée.";
  }
  if (lower.includes("token has expired") || lower.includes("invalid")) {
    return "Code invalide ou expiré. Vérifiez les 6 chiffres ou redemandez un code.";
  }
  if (lower.includes("rate limit") || lower.includes("security purposes")) {
    return "Trop de demandes rapprochées. Patientez quelques instants avant de réessayer.";
  }
  return message;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useMemo(() => getSupabaseClient(), []);
  const isOnline = useOnlineStatus();
  const isAuthRequired = Boolean(client);
  const [session, setSession] = useState<Session | null>(null);
  const [offlineUser, setOfflineUser] = useState<CachedAuthUser | null>(() =>
    readCachedAuthUser()
  );
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(isAuthRequired && !readCachedAuthUser())
  );
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  useEffect(() => {
    if (!client) {
      setIsLoading(false);
      return;
    }

    let mounted = true;
    void client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const nextSession = data.session ?? null;
      setSession(nextSession);
      if (nextSession?.user) {
        writeCachedAuthUser(nextSession.user);
        setOfflineUser({ id: nextSession.user.id, email: nextSession.user.email ?? "" });
      } else if (isOnlineRef.current) {
        writeCachedAuthUser(null);
        setOfflineUser(null);
      }
      setIsLoading(false);
    });

    const { data: sub } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.user) {
        writeCachedAuthUser(nextSession.user);
        setOfflineUser({ id: nextSession.user.id, email: nextSession.user.email ?? "" });
      } else if (event === "SIGNED_OUT" && isOnlineRef.current) {
        writeCachedAuthUser(null);
        setOfflineUser(null);
      }
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [client]);

  useEffect(() => {
    if (!client || !isOnline || session) return;
    let cancelled = false;
    void client.auth.getSession().then(({ data }) => {
      if (cancelled || !data.session) return;
      setSession(data.session);
      writeCachedAuthUser(data.session.user);
      setOfflineUser({ id: data.session.user.id, email: data.session.user.email ?? "" });
    });
    return () => {
      cancelled = true;
    };
  }, [client, isOnline, session]);

  const sendOtpCode = useCallback(
    async (rawEmail: string) => {
      if (!client) return;
      const email = rawEmail.trim().toLowerCase();
      const { error } = await client.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: false },
      });
      if (error) {
        throw new Error(translateAuthError(error.message));
      }
    },
    [client]
  );

  const verifyOtpCode = useCallback(
    async (rawEmail: string, rawCode: string) => {
      if (!client) return;
      const email = rawEmail.trim().toLowerCase();
      const token = rawCode.replace(/\D/g, "").slice(0, 6);
      const { data, error } = await client.auth.verifyOtp({
        email,
        token,
        type: "email",
      });
      if (error) {
        throw new Error(translateAuthError(error.message));
      }
      if (data.session) {
        setSession(data.session);
        writeCachedAuthUser(data.session.user);
        setOfflineUser({ id: data.session.user.id, email: data.session.user.email ?? "" });
      }
    },
    [client]
  );

  const signOut = useCallback(async () => {
    if (!client) return;
    await client.auth.signOut();
    writeCachedAuthUser(null);
    setOfflineUser(null);
    setSession(null);
  }, [client]);

  const fallbackUser = !session && offlineUser ? (offlineUser as unknown as User) : null;
  const user = session?.user ?? fallbackUser;
  const isAuthenticated = Boolean(session || fallbackUser);

  const value: AuthContextValue = useMemo(
    () => ({
      client,
      user,
      session,
      isAuthenticated,
      isAuthRequired,
      isLoading,
      sendOtpCode,
      verifyOtpCode,
      signOut,
    }),
    [client, user, session, isAuthenticated, isAuthRequired, isLoading, sendOtpCode, verifyOtpCode, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth doit être utilisé à l'intérieur de AuthProvider");
  }
  return ctx;
}
