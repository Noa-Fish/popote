import styles from "./ScoreBadge.module.css";

interface ScoreBadgeProps {
  id: string;
  score: string;
  label?: string;
}

const NUTRI_GRADES = [
  { letter: "A", color: "#038141" },
  { letter: "B", color: "#85BB2F" },
  { letter: "C", color: "#FECB02", darkText: true },
  { letter: "D", color: "#EE8100" },
  { letter: "E", color: "#E63E11" },
];

const GREEN_COLORS: Record<string, string> = {
  "A+": "#146B3A",
  A: "#1E8E3E",
  B: "#76B82A",
  C: "#F7C600",
  D: "#EE7F00",
  E: "#D9381E",
  F: "#B91C1C",
};

export function ScoreBadge({ id, score, label }: ScoreBadgeProps) {
  const normScore = (score || "").trim().toUpperCase();

  if (id === "nutriscore") {
    return (
      <svg
        className={styles.badgeSvg}
        viewBox="0 0 116 40"
        role="img"
        aria-label={label || `Nutri-score ${normScore}`}
      >
        <text
          x="58"
          y="9"
          textAnchor="middle"
          fontSize="7"
          fontWeight="800"
          fill="#6E655F"
          letterSpacing="0.5"
        >
          NUTRI-SCORE
        </text>
        {NUTRI_GRADES.map((g, idx) => {
          const isActive = g.letter === normScore;
          const x = 6 + idx * 21;
          const textFill = isActive
            ? g.darkText
              ? "#1F1A17"
              : "#FFFFFF"
            : "rgba(255,255,255,0.78)";
          return isActive ? (
            <g key={g.letter}>
              <rect
                x={x - 1.5}
                y={12}
                width={22}
                height={25}
                rx={6}
                fill={g.color}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <text
                x={x + 9.5}
                y={29}
                textAnchor="middle"
                fontSize="13"
                fontWeight="800"
                fill={textFill}
              >
                {g.letter}
              </text>
            </g>
          ) : (
            <g key={g.letter}>
              <rect
                x={x}
                y={15}
                width={19}
                height={19}
                rx={4}
                fill={g.color}
                opacity="0.82"
              />
              <text
                x={x + 9.5}
                y={28.5}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill={textFill}
              >
                {g.letter}
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  if (id === "greenscore") {
    const bg = GREEN_COLORS[normScore] || "#1E8E3E";
    const textColor = normScore === "C" ? "#1F1A17" : "#FFFFFF";
    return (
      <svg
        className={styles.badgeSvg}
        viewBox="0 0 92 40"
        role="img"
        aria-label={label || `Green-score ${normScore}`}
      >
        <text
          x="46"
          y="9"
          textAnchor="middle"
          fontSize="6.8"
          fontWeight="800"
          fill="#6E655F"
          letterSpacing="0.4"
        >
          GREEN-SCORE
        </text>
        <rect x="6" y="13" width="80" height="23" rx="11.5" fill={bg} />
        <path
          d="M23 19c-4.5 0-7.5 2.8-7.5 6.8 0 1.4.4 2.5 1.1 3.3 1.7-2.4 4.1-3.9 7.1-4.8-2.2 1.4-4 3.1-5.2 5.2 1 .4 2.1.6 3.3.6 4.4 0 7.7-3 7.7-7.4 0-1.4-.3-2.5-.8-3.5-1.5-.1-3.5-.2-5.7-.2z"
          fill={textColor}
          opacity="0.92"
        />
        <text
          x="56"
          y="29.5"
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="800"
          fill={textColor}
        >
          {normScore || "—"}
        </text>
      </svg>
    );
  }

  return <span>{normScore || label || "—"}</span>;
}
