import type { Session, SupabaseClient, User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getSupabaseClient } from "../../storage/adapters/supabase/supabaseClient";

interface AuthContextValue {
  client: SupabaseClient | null;
  user: User | null;
  session: Session | null;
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
  const isAuthRequired = Boolean(client);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isAuthRequired);

  useEffect(() => {
    if (!client) {
      setIsLoading(false);
      return;
    }

    let mounted = true;
    void client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setIsLoading(false);
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [client]);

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
      }
    },
    [client]
  );

  const signOut = useCallback(async () => {
    if (!client) return;
    await client.auth.signOut();
    setSession(null);
  }, [client]);

  const value: AuthContextValue = useMemo(
    () => ({
      client,
      user: session?.user ?? null,
      session,
      isAuthRequired,
      isLoading,
      sendOtpCode,
      verifyOtpCode,
      signOut,
    }),
    [client, session, isAuthRequired, isLoading, sendOtpCode, verifyOtpCode, signOut]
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
