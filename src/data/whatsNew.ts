import type { ReleaseNote, UpcomingItem } from "../domain/models/whatsNew";

export const RELEASES: ReleaseNote[] = [
  {
    id: "2026-12-29-invitations",
    date: "29 déc.",
    icon: "💌",
    tone: "coral",
    title: "Invitez vos proches",
    badge: "Nouveau",
    summary:
      "Générez un lien ou un QR code à partager pour inviter facilement vos proches sur Popote ou dans votre foyer.",
  },
  {
    id: "2026-12-28-profil-gouts-equipements",
    date: "28 déc.",
    icon: "✨",
    tone: "coral",
    title: "Profil, goûts & équipements",
    summary:
      "Personnalisez vos régimes, vos allergies et vos appareils de cuisine pour des recettes adaptées à votre foyer.",
  },
  {
    id: "2026-12-22-pwa-updates",
    date: "22 déc.",
    icon: "📲",
    tone: "coral",
    title: "Installation & espace Nouveautés",
    summary:
      "Ajoutez Popote sur votre écran d'accueil, votez sur les prochaines idées et proposez vos envies ou bugs.",
  },
  {
    id: "2026-12-22-stock",
    date: "22 déc.",
    icon: "🧊",
    tone: "success",
    title: "Stock anti-gaspi",
    summary:
      "Suivez ce qu'il reste dans vos placards et votre frigo avec une jauge visuelle et des alertes avant péremption.",
  },
  {
    id: "2026-12-22-foyer",
    date: "22 déc.",
    icon: "🏠",
    tone: "espresso",
    title: "Foyers partagés",
    summary:
      "Créez ou rejoignez un foyer par code d'invitation et passez d'un foyer à l'autre en un geste.",
  },
];

export const UPCOMING_ITEMS: UpcomingItem[] = [
  {
    id: "e5-home-carousels",
    icon: "✨",
    tone: "warning",
    stage: "Bientôt",
    title: "Accueil par thèmes & types de plat",
    description:
      "Sélections Rapide, Végé, Protéiné, Petit prix et filtres Apéritif, Entrée, Plat et Dessert.",
  },
  {
    id: "e6-recipe-lists",
    icon: "📚",
    tone: "espresso",
    stage: "Prévu",
    title: "Listes perso & foyer",
    description:
      "Organisez vos recettes dans des listes personnelles ou partagées, en lecture ou édition.",
  },
  {
    id: "e7-weekly-menu",
    icon: "📅",
    tone: "success",
    stage: "Prévu",
    title: "Menu de la semaine",
    description:
      "Planifiez Midi & Soir à plusieurs, avec des recettes ou des repas libres.",
  },
];
