import type { ReleaseNote, UpcomingItem } from "../domain/models/whatsNew";

export const RELEASES: ReleaseNote[] = [
  {
    id: "2026-12-22-pwa-updates",
    date: "22 déc.",
    title: "Installation & mises à jour automatiques",
    badge: "Nouveau",
    items: [
      "Guide pas à pas adapté à iPhone (Safari) et Android pour ajouter Popote sur l'écran d'accueil",
      "Mises à jour automatiques dès que vous revenez sur l'application",
      "Nouvel espace Nouveautés & À venir accessible dans Foyer",
    ],
  },
  {
    id: "2026-12-22-stock-fill",
    date: "22 déc.",
    title: "Stock « à l'œil » & thème expresso",
    items: [
      "Jauge visuelle à 4 niveaux pour suivre ce qu'il reste d'un coup d'œil",
      "Couleurs d'urgence plus lisibles sur les aliments bientôt périmés",
      "Fiche d'édition simplifiée et plus rapide sur téléphone",
    ],
  },
  {
    id: "2026-12-22-offline-households",
    date: "22 déc.",
    title: "Mode hors ligne & multi-foyers",
    items: [
      "Vos recettes restent consultables même sans réseau",
      "Changement de foyer rapide depuis l'onglet Foyer",
      "Profils simplifiés avec prénom pour chaque membre",
    ],
  },
];

export const UPCOMING_ITEMS: UpcomingItem[] = [
  {
    id: "e4-tastes-equipment",
    title: "Goûts & équipements du foyer",
    description:
      "Filtrer les recettes selon les préférences de chacun et les ustensiles disponibles.",
  },
  {
    id: "e5-home-carousels",
    title: "Accueil par thèmes",
    description:
      "Découvrir des sélections Rapide, Végé, Protéiné, Dessert et Petit prix dès l'ouverture.",
  },
  {
    id: "e6-recipe-lists",
    title: "Listes de recettes partagées",
    description:
      "Créer vos propres listes perso ou foyer et les partager en lecture ou édition.",
  },
  {
    id: "e7-weekly-menu",
    title: "Menu de la semaine",
    description:
      "Planifier Midi & Soir à plusieurs, avec des recettes ou des entrées libres.",
  },
];
