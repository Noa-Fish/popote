# Popote

Application web progressive (PWA) privée de **gestion de cuisine du quotidien** pour un foyer, **100 % hors ligne et pilotable à la main**.

> Ce dépôt public contient uniquement le code applicatif de Popote (**0 recette ni donnée privée embarquée**).

## Fonctionnalités actuelles

- **Catalogue de recettes** : grille responsive (2 à 5 colonnes), favoris, recherche instantanée sans accents avec suggestions d'ingrédients, tri (défaut, note, rapidité, popularité) et panneau de filtres avancés (ingrédients par rayons, régimes, temps max, budget, vidéo).
- **Fiche recette détaillée** : mise en page mobile et split-screen desktop (`420px / 1fr`), lecteur vidéo synchronisé aux timecodes des étapes (streaming CDN à la volée), ajustement dynamique du nombre de couverts (`1–20 pers.`), ustensiles, notes personnelles par recette, maintien d'écran allumé (*Screen Wake Lock*), valeurs nutritionnelles et badges Nutri-Score / Green-Score SVG locaux.
- **Inventaire & stock anti-gaspi (`/stock`)** : suivi par zone (`frigo`, `placard`, `congelateur`), ajout rapide, alertes DLC et déduction directe depuis une recette.
- **Stockage *Offline-First* + Sync Supabase** : persisté localement dans `IndexedDB` (`popote_db`) derrière un `StorageAdapter` isolé par `householdId`, synchronisé avec **Supabase** (Postgres + Storage pour les images ; voir [`src/storage/adapters/supabase/schema.reference.sql`](src/storage/adapters/supabase/schema.reference.sql)).
- **PWA installable & hors ligne** : générée par `vite-plugin-pwa` avec polices open-source (`Bricolage Grotesque` + `Instrument Sans`) auto-hébergées.

## Déploiement

- Production (Vercel) : <https://popote-eight-pied.vercel.app>

## Stack technique

- **Frontend** : Vite 6 + React 19 + TypeScript strict + React Router
- **Styles** : Design Tokens CSS (`#FAF2EA`) + CSS Modules
- **Stockage** : `IndexedDB` via `idb` + sync Supabase (`@supabase/supabase-js`)
- **PWA** : `vite-plugin-pwa` (Workbox)
- **Tests** : Vitest + `fake-indexeddb` + Testing Library

## Démarrage rapide

```bash
npm install
npm run dev
```

Commandes utiles :

```bash
npm run typecheck   # Vérification TypeScript stricte
npm test            # Suite de tests unitaires Vitest
npm run build       # Build de production + génération PWA (dist/)
npm run preview     # Aperçu du build de production
```

## Format d'import `PopoteDataPack` (`.json`)

L'application démarre volontairement avec un catalogue vide. Depuis le bouton **Catalogue** dans la barre du haut (ou l'écran d'accueil), importez un fichier `.json` conforme au format :

```json
{
  "format": "popote-data-pack",
  "version": 1,
  "exportedAt": "2026-12-12T00:00:00.000Z",
  "recipes": [ ... ],
  "ingredients": [ ... ]
}
```

*(Les tableaux bruts de recettes `Recipe[]` sont également acceptés lors de l'import.)*

## Surcharges locales (`.gitignore`)

Pour un usage personnel en développement ou auto-hébergé, deux emplacements sont automatiquement détectés par Vite sans jamais être versionnés dans Git :

1. **Catalogue local auto-chargé** : `public/data/local/popote-pack.json`
   - Si ce fichier est présent sur disque et que le foyer courant ne contient pas encore de recettes dans `IndexedDB`, il est importé automatiquement au premier démarrage.
2. **Polices locales optionnelles** : `public/fonts/local/local-fonts.css`
   - Si ce fichier existe sur disque, Vite l'injecte automatiquement dans `<head>` pour surcharger `--font-display` et `--font-sans`. Lorsqu'il est absent, aucune requête supplémentaire n'est émise.

## Conventions Git

- **Branches permanentes** : `main` (Production, protégée par ruleset GitHub — PR obligatoire) ← `develop` (Préproduction, sans force-push ni suppression) ← branches `feat/...`, `fix/...`, `docs/...` via Pull Requests.
- **Commits** : [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
