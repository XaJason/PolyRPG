# Dossier common

Ce dossier `common` devrait seulement être utilisé pour des interfaces partagées entre le client et le server, et non pour de la logique d'application.

## Portée du dossier

- Interfaces, types et contrats partagés
- Enums partagés
- Constantes légères partagées

Ce dossier ne doit pas contenir de logique applicative, de services Angular/NestJS, ni de code de rendu.

## Assets partagés

Les assets de jeu canoniques (tuiles et manifestes de métadonnées) sont centralisés dans `packages/game-assets`.

- `packages/game-assets/assets/tiles` contient les fichiers images sources
- `packages/game-assets/src/manifest` contient les manifestes purs consommés par le client et le serveur

Cette séparation garde `common` propre et évite d'en faire un dossier fourre-tout.

Raison :

> Un service au terme Angular du terme (client) est différent d’un service au sens typedi/nestjs (serveur). En prenant en compte que chaque projet compilera chaque fichier, on ne vous conseille pas de mettre de logique dans ce dossier. Des constantes c’est passable.
>
> Un problème de mettre la logique dans le common c’est les tests. Il faut aussi faire des tests standalone. Ce qui devient compliqué.
