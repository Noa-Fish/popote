export function HeartIcon({ filled = false }: { filled?: boolean }) {
  return filled ? (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
    </svg>
  );
}

export function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" strokeLinecap="round" />
    </svg>
  );
}

export function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function KnifeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M17.768 3.81a2.768 2.768 0 1 1 3.914 3.915l-3.768 3.768 1.793 1.793a1 1 0 0 1-.043 1.455l-4.254 3.78a11 11 0 0 1-11.64 1.89l-1.164-.499a1 1 0 0 1-.279-1.659L13.31 8.27l4.458-4.458Zm-3.8 6.564-9.14 8.31a9 9 0 0 0 9.254-1.657l3.461-3.077-3.576-3.575Zm1.446-1.38 1.086 1.085 3.768-3.768a.768.768 0 0 0-1.086-1.086z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function PotIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M5.553 1.106a1 1 0 0 1 1.341.447l.5 1a3.24 3.24 0 0 1 0 2.894 1.24 1.24 0 0 0 0 1.106l.5 1a1 1 0 1 1-1.788.894l-.5-1a3.24 3.24 0 0 1 0-2.894 1.24 1.24 0 0 0 0-1.106l-.5-1a1 1 0 0 1 .447-1.341m-1.658 8.896A3 3 0 0 0 4 16h.495l.15 1.498A5 5 0 0 0 9.62 22h4.76a5 5 0 0 0 4.975-4.502l.15-1.498H20a3 3 0 0 0 .105-5.998V10H3.895zm.2 1.998H4a1 1 0 1 0 0 2h.295zm13.8 0H6.105l.53 5.299A3 3 0 0 0 9.62 20h4.76a3 3 0 0 0 2.985-2.701zm2.01 0H20a1 1 0 1 1 0 2h-.295zM10 14a1 1 0 1 0 0 2h4a1 1 0 1 0 0-2z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function FlameIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M4.64 6.066a1 1 0 0 0-.61.69C3.27 10.299 3 11.889 3 13a9 9 0 1 0 18 0c0-1.1-.45-3.8-1.36-5.6-.4-.8-.9-1.4-1.64-1.4a1 1 0 0 0-.894.553c-.45.9-1.2 1.1-1.889.819-.4-.32-.697-.94-.596-1.647l.369-2.584A1 1 0 0 0 14 2c-1.713 0-3.459.57-4.79 1.753-.98.872-1.704 2.05-2.026 3.501l-1.63-1.086a1 1 0 0 0-.914-.1Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function ChevronsUpDownIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </svg>
  );
}

export function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function ShareIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

export function PrintIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="6 9 6 2 18 2 18 9" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </svg>
  );
}

