import { useId, type SVGProps } from "react";
import type { HabitKey } from "../../domain/models/recipe";

interface IconProps {
  className?: string;
}

const STROKE_PROPS = {
  viewBox: "0 0 32 32",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const DIET_SVG_PROPS: SVGProps<SVGSVGElement> = {
  viewBox: "0 0 28 28",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

/** Sans lactose — brique de lait barrée */
export function LactoseFreeIcon(props: SVGProps<SVGSVGElement>) {
  const maskId = useId();
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="28" height="28" fill="white" />
          <line x1="5.5" y1="22.5" x2="22.5" y2="5.5" stroke="black" strokeWidth={4.6} strokeLinecap="round" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <path className="soft-fill" d="M7 11.2H15.8V23.2C15.8 23.6 15.4 24 15 24H8.2C7.5 24 7 23.5 7 22.8V11.2Z" stroke="none" />
        <path d="M9.5 7.6V5.6C9.5 5.2 9.8 4.8 10.3 4.8H17.7C18.2 4.8 18.5 5.2 18.5 5.6V7.6" />
        <path d="M9.5 7.6L7 11.2V22.8C7 23.5 7.5 24 8.2 24H19.8C20.5 24 21 23.5 21 22.8V11.2L18.5 7.6H9.5Z" />
        <path d="M7 11.2H15.8L18.5 7.6" />
        <line x1="15.8" y1="11.2" x2="15.8" y2="24" />
      </g>
      <line x1="5.5" y1="22.5" x2="22.5" y2="5.5" />
    </svg>
  );
}

/** Sans gluten — épi de blé barré */
export function GlutenFreeIcon(props: SVGProps<SVGSVGElement>) {
  const maskId = useId();
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="28" height="28" fill="white" />
          <line x1="5.5" y1="22.5" x2="22.5" y2="5.5" stroke="black" strokeWidth={4.6} strokeLinecap="round" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <line x1="14" y1="11" x2="14" y2="24" />
        <path className="soft-fill" d="M14 11C11.5 9.6 11.5 6.8 14 4.8C16.5 6.8 16.5 9.6 14 11Z" />
        <path className="soft-fill" d="M14 16C10.2 16 7.5 14 7.5 10.8C10.8 10.8 14 13 14 16Z" />
        <path className="soft-fill" d="M14 16C17.8 16 20.5 14 20.5 10.8C17.2 10.8 14 13 14 16Z" />
        <path className="soft-fill" d="M14 21.5C10.2 21.5 7.5 19.5 7.5 16.3C10.8 16.3 14 18.5 14 21.5Z" />
        <path className="soft-fill" d="M14 21.5C17.8 21.5 20.5 19.5 20.5 16.3C17.2 16.3 14 18.5 14 21.5Z" />
      </g>
      <line x1="5.5" y1="22.5" x2="22.5" y2="5.5" />
    </svg>
  );
}

/** Sans porc — tête de cochon barrée */
export function PorkFreeIcon(props: SVGProps<SVGSVGElement>) {
  const maskId = useId();
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="28" height="28" fill="white" />
          <line x1="5.5" y1="22.5" x2="22.5" y2="5.5" stroke="black" strokeWidth={4.6} strokeLinecap="round" />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        <path d="M10.5 8.5C9.5 6.8 6.2 6.8 5.6 9C5.3 10.2 5.6 11.4 6.2 12.2L9.5 11.6C10.2 11.5 10.6 10.9 10.6 10.2V8.5" />
        <path d="M17.5 8.5C18.5 6.8 21.8 6.8 22.4 9C22.7 10.2 22.4 11.4 21.8 12.2L18.5 11.6C17.8 11.5 17.4 10.9 17.4 10.2V8.5" />
        <path d="M10.5 8.5C12.5 7.8 15.5 7.8 17.5 8.5" />
        <path d="M7 12.2C6.4 13.8 6.2 15.8 6.8 18C7.8 21.2 10.6 22.8 14 22.8C17.4 22.8 20.2 21.2 21.2 18C21.8 15.8 21.6 13.8 21 12.2" />
        <rect className="soft-fill" x="9.6" y="15.2" width="8.8" height="6" rx="3" />
        <circle cx="12.3" cy="18.2" r="1" fill="currentColor" stroke="none" />
        <circle cx="15.7" cy="18.2" r="1" fill="currentColor" stroke="none" />
      </g>
      <line x1="5.5" y1="22.5" x2="22.5" y2="5.5" />
    </svg>
  );
}

/** Végétalien (vegan) — brocoli et feuille */
export function VeganIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <path className="soft-fill" d="M10.6 16.2C7.2 16 5.8 13.6 5.8 7.5C8.8 8 10.8 9.6 11.8 11.4" />
      <path d="M10.6 16.2L11.6 22.8L14.6 17.8" />
      <path className="soft-fill" d="M10.6 16.2C9.2 14.6 9.8 11.8 12 11.4C12.4 8.8 14.8 7.8 16.5 8.8C18.2 6.4 22.2 7.6 21.8 11C22.8 12.8 21.6 15.6 19.2 16C18.8 18.4 16 19.4 14.6 17.8Z" />
    </svg>
  );
}

/** Végétarien — carotte */
export function VegetarianIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <path className="soft-fill" d="M17.8 10.2C16.1 8.5 13.6 8.8 12.4 10.7L6.5 19.5C5.6 20.9 7.1 22.4 8.5 21.5L17.3 15.6C19.2 14.4 19.5 11.9 17.8 10.2Z" />
      <line x1="11.2" y1="13" x2="13.2" y2="15" />
      <line x1="9.1" y1="16.2" x2="10.6" y2="17.7" />
      <path d="M17.8 10.2C17.8 8.3 17.2 6.8 16.2 5.8" />
      <line x1="17.8" y1="10.2" x2="21.4" y2="6.6" />
      <path d="M17.8 10.2C19.7 10.2 21.2 10.8 22.2 11.8" />
    </svg>
  );
}

/** Pesco-végétarien — poisson */
export function PescatarianIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <path className="soft-fill" d="M21.6 6.4C15.5 5.2 10.2 10.4 10.6 17.4C17.6 17.8 22.8 12.5 21.6 6.4Z" />
      <path d="M15.4 7.4C15.8 10.2 17.8 12.2 20.6 12.6" />
      <circle cx="19" cy="9" r="1" fill="currentColor" stroke="none" />
      <path d="M14 8.3C11.8 7.3 9.5 7.5 8.2 8.8C9.3 10.2 10.1 11.4 11.2 12.3" />
      <path d="M19.7 14C20.7 16.2 20.5 18.5 19.2 19.8C17.8 18.7 16.6 17.9 15.7 16.8" />
      <path className="soft-fill" d="M10.6 17.4C8.4 15.6 6.2 16 5.6 17.8C6.6 19.2 7.6 19.5 8.6 19.4C8.5 20.4 8.8 21.4 10.2 22.4C12 21.8 12.4 19.6 10.6 17.4Z" />
    </svg>
  );
}

export function DietPreferenceIcon({
  habit,
  className,
}: {
  habit: HabitKey;
  className?: string;
}) {
  switch (habit) {
    case "dairyFree":
      return <LactoseFreeIcon className={className} />;
    case "glutenFree":
      return <GlutenFreeIcon className={className} />;
    case "porkless":
      return <PorkFreeIcon className={className} />;
    case "vegan":
      return <VeganIcon className={className} />;
    case "vegetarian":
      return <VegetarianIcon className={className} />;
    case "pescatarian":
      return <PescatarianIcon className={className} />;
  }
}

/** Micro-ondes */
export function MicrowaveIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <rect className="soft-fill" x="5.5" y="7.5" width="12.3" height="12.2" rx="1.4" stroke="none" />
      <rect x="4.5" y="6.5" width="19" height="14.2" rx="2.4" />
      <line x1="17.8" y1="6.5" x2="17.8" y2="20.7" />
      <line x1="14.2" y1="10.8" x2="14.2" y2="16.4" />
      <circle cx="20.8" cy="11.3" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="20.8" cy="15.9" r="1.1" fill="currentColor" stroke="none" />
      <line x1="7.5" y1="20.7" x2="7.5" y2="22.3" />
      <line x1="20.5" y1="20.7" x2="20.5" y2="22.3" />
    </svg>
  );
}

/** Four */
export function OvenIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <rect className="soft-fill" x="6.5" y="12.2" width="15" height="8.4" rx="1" stroke="none" />
      <rect x="5.5" y="4.8" width="17" height="16.8" rx="2.4" />
      <line x1="5.5" y1="11.2" x2="22.5" y2="11.2" />
      <circle cx="9.2" cy="8" r="1.05" fill="currentColor" stroke="none" />
      <line x1="12.6" y1="8" x2="15.4" y2="8" />
      <circle cx="18.8" cy="8" r="1.05" fill="currentColor" stroke="none" />
      <line x1="10.2" y1="14.6" x2="17.8" y2="14.6" />
      <line x1="8.5" y1="21.6" x2="8.5" y2="23.2" />
      <line x1="19.5" y1="21.6" x2="19.5" y2="23.2" />
    </svg>
  );
}

/** Plaques de cuisson */
export function CooktopIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <rect x="4.2" y="5.2" width="19.6" height="17.6" rx="2.4" />
      <circle className="soft-fill" cx="9.2" cy="10.4" r="1.75" />
      <circle className="soft-fill" cx="15.9" cy="10.4" r="1.75" />
      <circle className="soft-fill" cx="9.2" cy="17.6" r="1.75" />
      <circle className="soft-fill" cx="15.9" cy="17.6" r="1.75" />
      <circle cx="20.7" cy="10.4" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="20.7" cy="14" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="20.7" cy="17.6" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Mixeur */
export function BlenderIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <path className="soft-fill" d="M8.7 12.2C10.3 11.2 11.8 13.2 13.4 12.2C14.7 11.4 15.8 12.1 16.9 12.2L16.3 17.4H9.3L8.7 12.2Z" stroke="none" />
      <path d="M11.1 6.8V5.6C11.1 5.1 11.5 4.8 12 4.8H13.6C14.1 4.8 14.5 5.1 14.5 5.6V6.8" />
      <line x1="7.2" y1="6.8" x2="18.4" y2="6.8" />
      <path d="M8.1 6.8H17.5L16.3 17.4H9.3L8.1 6.8Z" />
      <path d="M8.8 12.2C10.4 11.2 11.8 13.2 13.4 12.2C14.7 11.4 15.8 12.1 16.8 12.2" />
      <path d="M17.2 9.2H19.5C20.4 9.2 21 9.9 20.9 10.8L20.5 13.6C20.4 14.4 19.7 15 18.9 15H16.6" />
      <path d="M9.3 17.4H16.3L17.6 21.8C17.8 22.6 17.2 23.3 16.4 23.3H9.2C8.4 23.3 7.8 22.6 8 21.8L9.3 17.4Z" />
      <circle cx="12.8" cy="20.4" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Robot cuiseur */
export function MulticookerIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <path className="soft-fill" d="M7.8 9.6H20.2V19.4C20.2 20.8 19.1 21.9 17.7 21.9H10.3C8.9 21.9 7.8 20.8 7.8 19.4V9.6Z" />
      <path d="M12 6.8V5.6C12 5.1 12.4 4.7 12.9 4.7H15.1C15.6 4.7 16 5.1 16 5.6V6.8" />
      <path d="M7.2 9.6C7.2 7.9 8.6 6.8 10.4 6.8H17.6C19.4 6.8 20.8 7.9 20.8 9.6H7.2Z" />
      <line x1="5.2" y1="11.6" x2="7.8" y2="11.6" />
      <line x1="20.2" y1="11.6" x2="22.8" y2="11.6" />
      <path d="M10.6 23.4V16.2C10.6 14.9 11.7 13.8 13 13.8H15C16.3 13.8 17.4 14.9 17.4 16.2V23.4" />
      <circle cx="14" cy="18.1" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Air-fryer */
export function AirFryerIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...DIET_SVG_PROPS} {...props}>
      <path className="soft-fill" d="M6.8 14.2H21.2V21.4C21.2 22.3 20.5 23 19.6 23H8.4C7.5 23 6.8 22.3 6.8 21.4V14.2Z" stroke="none" />
      <path d="M9.9 5H18.1C19 5 19.7 5.6 19.9 6.5L21.2 14.2V21.4C21.2 22.3 20.5 23 19.6 23H8.4C7.5 23 6.8 22.3 6.8 21.4V14.2L8.1 6.5C8.3 5.6 9 5 9.9 5Z" />
      <circle cx="14" cy="8.8" r="1.3" fill="currentColor" stroke="none" />
      <line x1="6.8" y1="14.2" x2="12.1" y2="14.2" />
      <line x1="15.9" y1="14.2" x2="21.2" y2="14.2" />
      <rect x="12.1" y="12.6" width="3.8" height="7.2" rx="1.9" />
    </svg>
  );
}

export function EquipmentPreferenceIcon({
  equipmentKey,
  className,
}: {
  equipmentKey: string;
  className?: string;
}) {
  switch (equipmentKey) {
    case "plaques de cuisson":
      return <CooktopIcon className={className} />;
    case "robot cuiseur":
      return <MulticookerIcon className={className} />;
    case "four":
      return <OvenIcon className={className} />;
    case "micro-ondes":
      return <MicrowaveIcon className={className} />;
    case "air-fryer":
      return <AirFryerIcon className={className} />;
    case "mixeur":
      return <BlenderIcon className={className} />;
    case "batteur":
      return (
        <svg className={className} {...STROKE_PROPS}>
          <path d="M9 9h14a2 2 0 0 1 2 2v4H7v-4a2 2 0 0 1 2-2Z" />
          <path d="M11 9V6.5A1.5 1.5 0 0 1 12.5 5H19" />
          <path d="M12.5 15v8c-2 0-2.5 3 0 3s2-3 0-3" />
          <path d="M19.5 15v8c-2 0-2.5 3 0 3s2-3 0-3" />
        </svg>
      );
    case "robot patissier":
      return (
        <svg className={className} {...STROKE_PROPS}>
          <path d="M8 25h17" />
          <path d="M9 25V9a2 2 0 0 1 2-2h11v4h-6" />
          <path d="M19 11v4" />
          <path d="M13 18h10l-1.5 7h-7L13 18Z" />
        </svg>
      );
    case "cookeo":
      return (
        <svg className={className} {...STROKE_PROPS}>
          <path d="M7 13h18v9a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4v-9Z" />
          <path d="M9 13c0-3 3-5 7-5s7 2 7 5" />
          <line x1="13" y1="6" x2="19" y2="6" />
          <circle cx="16" cy="20" r="2.2" />
        </svg>
      );
    case "thermomix":
      return (
        <svg className={className} {...STROKE_PROPS}>
          <path d="M9 7h10l-1.2 11H10.2L9 7Z" />
          <path d="M6 18h20v6a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-6Z" />
          <circle cx="21" cy="22" r="1.5" />
          <line x1="10" y1="22" x2="15" y2="22" />
        </svg>
      );
    case "panier vapeur":
      return (
        <svg className={className} {...STROKE_PROPS}>
          <path d="M12 5c.8 1.2-.8 2.2 0 3.4" />
          <path d="M16 4c.8 1.2-.8 2.2 0 3.4" />
          <path d="M20 5c.8 1.2-.8 2.2 0 3.4" />
          <path d="M6 12h20l-2 11a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2L6 12Z" />
          <line x1="8" y1="16.5" x2="24" y2="16.5" />
          <line x1="9" y1="21" x2="23" y2="21" />
        </svg>
      );
    case "gaufrier":
      return (
        <svg className={className} {...STROKE_PROPS}>
          <rect x="6" y="7" width="20" height="18" rx="4" />
          <line x1="6" y1="13" x2="26" y2="13" />
          <line x1="6" y1="19" x2="26" y2="19" />
          <line x1="12.5" y1="7" x2="12.5" y2="25" />
          <line x1="19.5" y1="7" x2="19.5" y2="25" />
        </svg>
      );
    default:
      return (
        <svg className={className} {...STROKE_PROPS}>
          <rect x="7" y="7" width="18" height="18" rx="4" />
          <circle cx="16" cy="16" r="4" />
        </svg>
      );
  }
}

export function UtensilsShortcutIcon({ className }: IconProps) {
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
      <rect x="4" y="4" width="16" height="16" rx="2.5" />
      <line x1="4" y1="9" x2="20" y2="9" />
      <rect x="7.5" y="12" width="9" height="5" rx="1" />
    </svg>
  );
}
