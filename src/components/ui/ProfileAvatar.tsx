import { useEffect, useState } from "react";
import { getProfileInitial } from "../../domain/models/household";
import { UserIcon } from "./Icons";
import styles from "./ProfileAvatar.module.css";

export type ProfileAvatarSize = "sm" | "md" | "lg";

const SIZE_PX: Record<ProfileAvatarSize, number> = {
  sm: 32,
  md: 36,
  lg: 64,
};

interface ProfileAvatarProps {
  avatarUrl?: string | null;
  firstName?: string | null;
  size?: ProfileAvatarSize;
  hasUnreadDot?: boolean;
  className?: string;
}

export function ProfileAvatar({
  avatarUrl,
  firstName,
  size = "md",
  hasUnreadDot = false,
  className = "",
}: ProfileAvatarProps) {
  const cleanUrl = avatarUrl?.trim() ?? "";
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [cleanUrl]);

  const showImage = Boolean(cleanUrl) && !imgFailed;
  const initial = showImage ? null : getProfileInitial(firstName);
  const px = SIZE_PX[size];

  const variantClass = showImage
    ? styles.circlePhoto
    : initial
      ? styles.circleInitial
      : styles.circleSilhouette;

  return (
    <span className={`${styles.avatar} ${styles[size]} ${className}`.trim()}>
      <span className={`${styles.circle} ${variantClass}`}>
        {showImage ? (
          <img
            src={cleanUrl}
            alt=""
            width={px}
            height={px}
            className={styles.img}
            onError={() => setImgFailed(true)}
          />
        ) : initial ? (
          <span className={styles.initial} aria-hidden="true">
            {initial}
          </span>
        ) : (
          <UserIcon className={styles.silhouette} />
        )}
      </span>
      {hasUnreadDot ? (
        <span className={styles.unreadDot} aria-label="Nouveautés non lues" />
      ) : null}
    </span>
  );
}
