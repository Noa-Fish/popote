import type { ReleaseNote, UpcomingItem } from "../domain/models/whatsNew";

export const RELEASES: ReleaseNote[] = [
  {
    id: "2026-12-22-pwa-updates",
    date: "22 déc.",
    icon: "📲",
    tone: "coral",
    title: "Application & mises à jour auto",
    badge: "Nouveau",
    summary:
      "Guide d'installation iPhone, Android et Chrome, mises à jour automatiques au retour sur l'app, et espace Nouveautés.",
  },
  {
    id: "2026-12-22-stock",
    date: "22 déc.",
    icon: "🧊",
    tone: "success",
    title: "Onglet Stock anti-gaspi",
    summary:
      "Suivez vos aliments par zone avec une jauge visuelle à 4 niveaux et des alertes couleur avant péremption.",
  },
  {
    id: "2026-12-22-foyer",
    date: "22 déc.",
    icon: "🏠",
    tone: "espresso",
    title: "Onglet Foyer & multi-foyers",
    summary:
      "Créez ou rejoignez un foyer par code d'invitation, changez de foyer en un geste et ajoutez votre prénom.",
  },
  {
    id: "2026-12-20-recettes",
    date: "20 déc.",
    icon: "🍲",
    tone: "warning",
    title: "Catalogue, fiches & mode hors ligne",
    summary:
      "Recherche par ingrédients, filtres rapides, vidéos, favoris, notes personnelles et consultation sans réseau.",
  },
];

export const UPCOMING_ITEMS: UpcomingItem[] = [
  {
    id: "e4-tastes-equipment",
    icon: "🌶️",
    tone: "coral",
    stage: "Prochainement",
    title: "Goûts & équipements",
    description:
      "Filtrez les recettes selon les préférences de chaque personne du foyer et vos ustensiles.",
  },
  {
    id: "e5-home-carousels",
    icon: "✨",
    tone: "warning",
    stage: "Bientôt",
    title: "Accueil par thèmes",
    description:
      "Des rangées Rapide, Végé, Protéiné, Dessert et Petit prix dès l'ouverture.",
  },
  {
    id: "e6-recipe-lists",
    icon: "📚",
    tone: "espresso",
    stage: "Prévu",
    title: "Listes partagées",
    description:
      "Créez vos propres listes perso ou foyer et partagez-les en lecture ou édition.",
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
