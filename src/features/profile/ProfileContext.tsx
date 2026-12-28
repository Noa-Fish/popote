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
import type { UserProfile } from "../../domain/models/household";
import type { HabitKey } from "../../domain/models/recipe";
import { processAvatarImage } from "../../domain/services/avatarService";
import {
  getUserProfile,
  removeUserAvatar,
  translateHouseholdError,
  uploadUserAvatar,
  upsertUserProfile,
} from "../../storage/adapters/supabase/householdCloudService";
import { useAuth } from "../auth/AuthContext";

export interface UserTastesInput {
  dietHabits: HabitKey[];
  excludedIngredients: string[];
}

interface ProfileContextValue {
  profile: UserProfile | null;
  isProfileLoading: boolean;
  updateFirstName: (firstName: string) => Promise<UserProfile>;
  updateAvatar: (file: File) => Promise<string>;
  removeAvatar: () => Promise<void>;
  updateTastes: (tastes: UserTastesInput) => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function profileCacheKey(userId: string): string {
  return `popote_user_profile_${userId}`;
}

export function readCachedUserProfile(userId: string): UserProfile | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(profileCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      userId,
      firstName: typeof parsed.firstName === "string" ? parsed.firstName : "",
      avatarUrl: typeof parsed.avatarUrl === "string" ? parsed.avatarUrl : "",
      dietHabits: Array.isArray(parsed.dietHabits) ? (parsed.dietHabits as HabitKey[]) : [],
      excludedIngredients: Array.isArray(parsed.excludedIngredients)
        ? parsed.excludedIngredients.filter((item): item is string => typeof item === "string")
        : [],
    };
  } catch {
    return null;
  }
}

export function writeCachedUserProfile(profile: UserProfile): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(profileCacheKey(profile.userId), JSON.stringify(profile));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

function createEmptyProfile(userId: string): UserProfile {
  return {
    userId,
    firstName: "",
    avatarUrl: "",
    dietHabits: [],
    excludedIngredients: [],
  };
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { client, user } = useAuth();
  const isOnline = useOnlineStatus();
  const userId = user?.id ?? null;

  const [profile, setProfile] = useState<UserProfile | null>(() =>
    userId ? readCachedUserProfile(userId) ?? createEmptyProfile(userId) : null
  );
  const [isProfileLoading, setIsProfileLoading] = useState<boolean>(Boolean(client && userId));

  const profileRef = useRef<UserProfile | null>(profile);
  profileRef.current = profile;
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!userId) {
      setProfile(null);
      return null;
    }
    if (!client || !isOnlineRef.current) {
      return profileRef.current;
    }
    const remote = await getUserProfile(client, userId);
    setProfile(remote);
    writeCachedUserProfile(remote);
    return remote;
  }, [client, userId]);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setIsProfileLoading(false);
      return;
    }

    const cached = readCachedUserProfile(userId);
    setProfile(cached ?? createEmptyProfile(userId));

    if (!client || !isOnlineRef.current) {
      setIsProfileLoading(false);
      return;
    }

    let cancelled = false;
    setIsProfileLoading(true);
    void getUserProfile(client, userId)
      .then((remote) => {
        if (cancelled) return;
        setProfile(remote);
        writeCachedUserProfile(remote);
      })
      .catch(() => {
        // Offline / transient error: keep cached profile
      })
      .finally(() => {
        if (!cancelled) setIsProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [client, userId, isOnline]);

  const updateFirstName = useCallback(
    async (nextFirstName: string): Promise<UserProfile> => {
      if (!client || !userId) {
        throw new Error("Connexion requise pour modifier le profil.");
      }
      if (!isOnlineRef.current) {
        throw new Error("Modification impossible hors ligne.");
      }
      const trimmed = nextFirstName.trim();
      const previous = profileRef.current ?? createEmptyProfile(userId);
      const optimistic: UserProfile = { ...previous, firstName: trimmed };
      setProfile(optimistic);
      writeCachedUserProfile(optimistic);

      try {
        const saved = await upsertUserProfile(client, { userId, firstName: trimmed });
        setProfile(saved);
        writeCachedUserProfile(saved);
        return saved;
      } catch (err) {
        setProfile(previous);
        writeCachedUserProfile(previous);
        throw err;
      }
    },
    [client, userId]
  );

  const updateAvatar = useCallback(
    async (file: File): Promise<string> => {
      if (!client || !userId) {
        throw new Error("Connexion requise pour modifier la photo.");
      }
      if (!isOnlineRef.current) {
        throw new Error("Modification impossible hors ligne.");
      }
      const { blob, contentType } = await processAvatarImage(file);
      const previous = profileRef.current ?? createEmptyProfile(userId);
      const previewUrl =
        typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
          ? URL.createObjectURL(blob)
          : "";

      if (previewUrl) {
        setProfile({ ...previous, avatarUrl: previewUrl });
      }

      try {
        const publicUrl = await uploadUserAvatar(
          client,
          userId,
          blob,
          contentType,
          previous.avatarUrl
        );
        const updated: UserProfile = {
          ...(profileRef.current ?? previous),
          avatarUrl: publicUrl,
        };
        setProfile(updated);
        writeCachedUserProfile(updated);
        return publicUrl;
      } catch (err) {
        setProfile(previous);
        throw err;
      } finally {
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
      }
    },
    [client, userId]
  );

  const removeAvatar = useCallback(async (): Promise<void> => {
    if (!client || !userId) {
      throw new Error("Connexion requise pour retirer la photo.");
    }
    if (!isOnlineRef.current) {
      throw new Error("Modification impossible hors ligne.");
    }
    const previous = profileRef.current ?? createEmptyProfile(userId);
    const optimistic: UserProfile = { ...previous, avatarUrl: "" };
    setProfile(optimistic);
    writeCachedUserProfile(optimistic);

    try {
      await removeUserAvatar(client, userId, previous.avatarUrl);
    } catch (err) {
      setProfile(previous);
      writeCachedUserProfile(previous);
      throw err;
    }
  }, [client, userId]);

  const updateTastes = useCallback(
    async (tastes: UserTastesInput): Promise<void> => {
      if (!client || !userId) {
        throw new Error("Connexion requise pour enregistrer vos goûts.");
      }
      if (!isOnlineRef.current) {
        throw new Error("Modification impossible hors ligne.");
      }

      const dietHabits = Array.from(new Set(tastes.dietHabits));
      const excludedIngredients = Array.from(
        new Set(tastes.excludedIngredients.map((s) => s.trim()).filter(Boolean))
      );

      const previous = profileRef.current ?? createEmptyProfile(userId);
      const optimistic: UserProfile = {
        ...previous,
        dietHabits,
        excludedIngredients,
      };
      setProfile(optimistic);
      writeCachedUserProfile(optimistic);

      try {
        const { data, error } = await client
          .from("user_profiles")
          .upsert(
            {
              user_id: userId,
              diet_habits: dietHabits,
              excluded_ingredients: excludedIngredients,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id" }
          )
          .select("user_id, first_name, avatar_url, diet_habits, excluded_ingredients")
          .single();

        if (error) {
          throw new Error(translateHouseholdError(error.message));
        }

        const row = data as {
          user_id: string;
          first_name: string | null;
          avatar_url?: string | null;
          diet_habits?: string[] | null;
          excluded_ingredients?: string[] | null;
        };
        const saved: UserProfile = {
          userId: row.user_id,
          firstName: row.first_name ?? previous.firstName,
          avatarUrl: row.avatar_url ?? previous.avatarUrl ?? "",
          dietHabits: (row.diet_habits ?? dietHabits) as HabitKey[],
          excludedIngredients: row.excluded_ingredients ?? excludedIngredients,
        };
        setProfile(saved);
        writeCachedUserProfile(saved);
      } catch (err) {
        setProfile(previous);
        writeCachedUserProfile(previous);
        throw err;
      }
    },
    [client, userId]
  );

  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      isProfileLoading,
      updateFirstName,
      updateAvatar,
      removeAvatar,
      updateTastes,
      refreshProfile,
    }),
    [
      profile,
      isProfileLoading,
      updateFirstName,
      updateAvatar,
      removeAvatar,
      updateTastes,
      refreshProfile,
    ]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) {
    throw new Error("useProfile doit être utilisé à l'intérieur de ProfileProvider");
  }
  return ctx;
}
