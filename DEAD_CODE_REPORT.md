# Rapport de Code Mort - Projet LOG2995

**Date**: 9 février 2026

## Résumé

Ce rapport identifie le code mort (fichiers, constantes, fonctions non utilisés) dans le projet.

---

## 🔴 Code Mort Confirmé

### 1. Constantes non utilisées dans `common/constants.ts`

#### `MAX_FLAGS_PER_MAP`
- **Fichier**: `common/constants.ts:18`
- **Valeur**: `1`
- **Statut**: ❌ **JAMAIS UTILISÉE**
- **Action recommandée**: Supprimer cette constante

#### `DEFAULT_WIDTH` et `DEFAULT_HEIGHT`
- **Fichier**: `common/constants.ts:13-14`
- **Valeurs**: `200` et `200`
- **Statut**: ❌ **JAMAIS UTILISÉES**
- **Action recommandée**: Supprimer ces constantes

---

## 🟡 Code Potentiellement Mort (À Vérifier)

### 2. Fichier de test avec mauvais nom

#### `game.service.spec.ts`
- **Fichier**: `client/src/app/services/game.service.spec.ts`
- **Problème**: Le fichier s'appelle `game.service.spec.ts` mais teste `GameMapService` (pas `GameService`)
- **Statut**: ⚠️ **NOM CONFUS** - Le fichier devrait s'appeler `game-map.service.spec.ts` pour être cohérent
- **Action recommandée**: Renommer le fichier en `game-map.service.spec.ts` OU vérifier s'il existe un `GameService` qui devrait être testé

### 3. Composant Lobby presque vide

#### `GameLobbyComponent`
- **Fichier**: `client/src/app/pages/lobby-page/lobby-page.component.ts`
- **Contenu**: Classe vide (seulement `export class GameLobbyComponent {}`)
- **Template**: Affiche seulement `<app-nav-bar title="LOBBY"></app-nav-bar>`
- **Statut**: ⚠️ **FONCTIONNALITÉ INCOMPLÈTE** - Le composant existe mais n'a aucune logique
- **Note**: Le composant est référencé dans le routing (`main.ts:33`), donc il est utilisé mais incomplet
- **Action recommandée**: Soit compléter la fonctionnalité, soit documenter pourquoi c'est vide (feature à venir)

---

## ✅ Code Utilisé (Pas Mort)

### Constantes utilisées (à garder)
- ✅ `MAX_USERNAME_LENGTH`, `MIN_USERNAME_LENGTH`, `USERNAME_VALID_PATTERN` - Utilisées dans `player-creation-page.component.ts`
- ✅ `MAX_VALUE` - Utilisé dans `player-creation-page.component.ts:118`
- ✅ `PREVIEW_IMAGE_CONFIG` - Utilisé dans `editor-tile-area.component.ts`
- ✅ `NAME_MAX_LENGTH`, `DESCRIPTION_MAX_LENGTH` - Utilisées dans plusieurs composants
- ✅ `DEFAULT_TILE_TYPE` - Utilisé dans plusieurs fichiers
- ✅ `MAP_SIZES_INFOS` - Utilisé dans plusieurs fichiers

### Fichiers utilisés (à garder)
- ✅ `CanvasTestHelper` - Utilisé dans `canvas-test-helper.spec.ts` (fichier de test)
- ✅ `loadImage` (image.util.ts) - Utilisé dans `editor-tile-area.component.ts`
- ✅ `HomeButtonComponent` - Utilisé dans `nav-bar.component.html`
- ✅ `AppComponent` - Utilisé dans `main.ts` comme composant racine
- ✅ `NoGamesComponent` - Utilisé dans `admin-page.component.html` et `new-game-page.component.html`

---

## 📋 Actions Recommandées

### Priorité Haute
1. **Supprimer `MAX_FLAGS_PER_MAP`** de `common/constants.ts`
2. **Supprimer `DEFAULT_WIDTH` et `DEFAULT_HEIGHT`** de `common/constants.ts`

### Priorité Moyenne
3. **Renommer `game.service.spec.ts`** en `game-map.service.spec.ts` pour éviter la confusion
4. **Documenter ou compléter `GameLobbyComponent`** - Si c'est une feature à venir, ajouter un commentaire TODO

---

## Notes

- Le fichier `app.component.scss` a déjà été supprimé (vide et non utilisé)
- Les fichiers `communication.service.ts` et `logger.service.ts` ont déjà été supprimés (code mort confirmé)
- La plupart des autres fichiers et constantes sont utilisés et doivent être conservés
