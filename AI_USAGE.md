# Déclaration d'utilisation des SIAG

Ce fichier centralise les déclarations d'utilisation de l'IA générative pour les parties du projet
qui n'ont pas de déclaration dans le code source.

Les outils utilisés incluent GitHub Copilot, ChatGPT, Claude, Cursor, Google Antigravity, Gemini, Perplexity. Tout le code généré a été lu,
compris et validé par le membre de l'équipe qui l'a intégré.

---

## Joueurs virtuels

La fonctionnalité **joueurs virtuels (JV)** a été implémentée avec une assistance SIAG significative
pour les critères suivants :

**Comportement général**

- Participation d'un JV à une partie comme un joueur normal
- Impossibilité pour un JV d'abandonner une partie (peut toutefois en être le gagnant)
- Utilisation des sanctuaires et portes
- Distinction visuelle des JV par rapport aux joueurs humains dans la liste des joueurs
- Délai aléatoire avant chaque déplacement ou action

**Profil agressif**

- Posture offensive systématique
- En mode CTF : poursuite prioritaire du joueur possédant le drapeau (si hors équipe)

**Profil défensif**

- Posture défensive systématique
- En mode CTF : déplacement vers le point de départ du joueur possédant le drapeau,
  ou la case libre la plus proche si occupé

**Mode CTF (tout profil)**

- Priorité à la récupération du drapeau et retour à la case de départ
- Acceptation automatique de toute demande de transfert de drapeau
- Aucune initiative de demande de transfert

---

## Tests de combat

Les tests de combat ont été générés avec une assistance SIAG significative pour :

- Génération des cas de test couvrant les différents scénarios de combat
- Implémentation des assertions et vérifications
- Structuration et organisation des suites de tests

---

_Conformément à la politique du cours, l'utilisation des SIAG est déclarée et la majorité
du travail provient des membres de l'équipe._
