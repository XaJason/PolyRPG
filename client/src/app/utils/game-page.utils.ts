import { OBJECT_TILES_INFO } from '@app/constants/game.constants';
import { GameActionData } from '@app/interfaces/game/game-action-info.interface';
import { ACTIONABLE_DIRECTIONS, MOVEMENTS } from '@common/common.constants';
import { Direction } from '@common/enum/direction.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { MapObject, Tile } from '@common/interface/tile.interface';

// AI use disclaimer
// All logic was extracted from the GamePageComponent and put into separate functions with the use of AI
// The logic itself was not modified, except for some minor adjustments needed to make it work outside of the component context
// (e.g. passing parameters instead of using class properties).
export namespace GamePageUtils {
    export function getTileAt(map: GameMap | undefined, position: Coordinate): Tile | undefined {
        return map?.tiles.at(position.x)?.at(position.y);
    }

    export function buildCoordinateKey(position: Coordinate): string {
        return `${position.x}:${position.y}`;
    }

    export function getCoordinateForDirection(position: Coordinate, direction: Direction): Coordinate {
        const movement = MOVEMENTS[direction];
        return {
            x: position.x + movement.x,
            y: position.y + movement.y,
        };
    }

    export function buildAdjacentCoordinateKeys(selfPosition: Coordinate): Set<string> {
        const adjacentCoordinateKeys = new Set<string>();
        for (const direction of ACTIONABLE_DIRECTIONS) {
            const adjacentCoordinate = getCoordinateForDirection(selfPosition, direction);
            adjacentCoordinateKeys.add(buildCoordinateKey(adjacentCoordinate));
        }

        return adjacentCoordinateKeys;
    }

    export function buildAdjacentPlayersByCoordinate(game: Game, self: Player, adjacentCoordinateKeys: Set<string>): Map<string, Player> {
        const playersByCoordinate = new Map<string, Player>();
        for (const player of game.players) {
            const playerPosition = player.state.position;
            if (!playerPosition || player.id === self.id || player.state.hasLeftGame) {
                continue;
            }

            const coordinateKey = buildCoordinateKey(playerPosition);
            if (adjacentCoordinateKeys.has(coordinateKey)) {
                playersByCoordinate.set(coordinateKey, player);
            }
        }

        return playersByCoordinate;
    }

    export function getAdjacentPlayerAt(adjacentPlayersByCoordinate: Map<string, Player>, targetCoordinate: Coordinate): Player | null {
        const coordinateKey = buildCoordinateKey(targetCoordinate);
        return adjacentPlayersByCoordinate.get(coordinateKey) ?? null;
    }

    export function isEligibleTransferTarget(self: Player, transferTarget: Player): boolean {
        const isSameTeam = self.team !== undefined && self.team === transferTarget.team;
        if (!isSameTeam) {
            return false;
        }

        return self.state.hasFlag !== transferTarget.state.hasFlag;
    }

    export function isDoorAt(game: Game | null, position: Coordinate): boolean {
        if (!game) {
            return false;
        }

        const terrainAtPosition = getTileAt(game.gameMap, position)?.terrainType;
        return terrainAtPosition === MapTerrainType.OpenDoor || terrainAtPosition === MapTerrainType.ClosedDoor;
    }

    export function isSanctuary(objectType: MapObjectType): boolean {
        return objectType === MapObjectType.CombatSanctuary || objectType === MapObjectType.HealthSanctuary;
    }

    export function isSanctuaryAt(game: Game | null, position: Coordinate): boolean {
        const sanctuaryObject = getSanctuaryObjectAt(game, position);
        if (!sanctuaryObject || sanctuaryObject.cooldown > 0) return false;

        return true;
    }

    export function isSanctuaryCoolingDownForPlayerAt(game: Game | null, self: Player | null, position: Coordinate): boolean {
        const sanctuaryObject = getSanctuaryObjectAt(game, position);
        if (!sanctuaryObject) {
            return false;
        }

        if (sanctuaryObject.cooldown > 0) {
            return true;
        }

        const isCombatSanctuary = sanctuaryObject.type === MapObjectType.CombatSanctuary;
        if (!isCombatSanctuary) {
            return false;
        }

        return hasActiveCombatSanctuaryBonus(self);
    }

    export function isSanctuaryInteractableAt(game: Game | null, self: Player | null, position: Coordinate): boolean {
        const sanctuaryObject = getSanctuaryObjectAt(game, position);
        if (!sanctuaryObject) {
            return false;
        }

        return !isSanctuaryCoolingDownForPlayerAt(game, self, position);
    }

    export function getSanctuaryTileCoordinates(game: Game | null, position: Coordinate): Coordinate[] {
        if (!game) {
            return [];
        }

        if (!isSanctuaryAt(game, position)) {
            return [];
        }

        const objectAtPosition = getObjectAt(game, position);
        if (!objectAtPosition) return [];

        let sanctuaryOrigin;

        if (objectAtPosition.origin) {
            sanctuaryOrigin = {
                x: objectAtPosition.origin.y,
                y: objectAtPosition.origin.x,
            };
        } else {
            sanctuaryOrigin = position;
        }

        const sanctuaryTileSize = OBJECT_TILES_INFO[objectAtPosition.type].tileSize;

        return buildObjectTileCoordinates(game, sanctuaryOrigin, sanctuaryTileSize);
    }

    function getObjectAt(game: Game, position: Coordinate): MapObject | null {
        return getTileAt(game.gameMap, position)?.object ?? null;
    }

    function getSanctuaryObjectAt(game: Game | null, position: Coordinate): MapObject | null {
        if (!game) {
            return null;
        }

        const objectAtPosition = getObjectAt(game, position);
        if (!objectAtPosition || !isSanctuary(objectAtPosition.type)) {
            return null;
        }

        return objectAtPosition;
    }

    function buildObjectTileCoordinates(game: Game, origin: Coordinate, tileSize: number): Coordinate[] {
        const tileCoordinates: Coordinate[] = [];

        for (let x = origin.x; x < origin.x + tileSize; x++) {
            for (let y = origin.y; y < origin.y + tileSize; y++) {
                if (!getTileAt(game.gameMap, { x, y })) {
                    continue;
                }

                tileCoordinates.push({ x, y });
            }
        }

        return tileCoordinates;
    }

    export function hasEnemyAt(self: Player | null, adjacentPlayersByCoordinate: Map<string, Player>, targetCoordinate: Coordinate): boolean {
        const targetPlayer = getAdjacentPlayerAt(adjacentPlayersByCoordinate, targetCoordinate);
        if (!self || !targetPlayer) {
            return false;
        }

        const isSameTeam = self.team !== undefined && self.team === targetPlayer.team;
        return !isSameTeam;
    }

    export function getTransferTargetNameAt(actionData: GameActionData, targetCoordinate: Coordinate): string | null {
        const { self, game, adjacentPlayersByCoordinate } = actionData;

        if (!self || !game || game.gameMap.gameType !== GameType.Ctf) {
            return null;
        }

        const transferTarget = getAdjacentPlayerAt(adjacentPlayersByCoordinate, targetCoordinate);
        if (!transferTarget || !isEligibleTransferTarget(self, transferTarget)) {
            return null;
        }

        return transferTarget?.name ?? null;
    }

    export function getActionTargetAt(actionData: GameActionData, coordinate: Coordinate): Coordinate[] {
        const { self, game, adjacentPlayersByCoordinate } = actionData;

        const isActionablePlayer =
            hasEnemyAt(self, adjacentPlayersByCoordinate, coordinate) || getTransferTargetNameAt(actionData, coordinate) !== null;
        const isActionableTile = isDoorAt(game, coordinate);
        const isInteractableSanctuary = isSanctuaryInteractableAt(game, self, coordinate);

        if (isActionablePlayer || isActionableTile) return [coordinate];

        if (isInteractableSanctuary) {
            return getSanctuaryTileCoordinates(game, coordinate);
        }

        return [];
    }

    export function buildActionTargetTiles(actionData: GameActionData): Coordinate[] {
        const selfPosition = actionData.self?.state.position;

        if (!selfPosition) {
            return [];
        }

        const validActionTargets: Coordinate[] = [];
        for (const direction of ACTIONABLE_DIRECTIONS) {
            const targetCoordinate = getCoordinateForDirection(selfPosition, direction);
            validActionTargets.push(...getActionTargetAt(actionData, targetCoordinate));
        }

        return validActionTargets;
    }

    export function getDirectionForAdjacentTargetTile(selfPosition: Coordinate | null | undefined, targetCoordinate: Coordinate): Direction | null {
        if (!selfPosition) return null;

        return (
            ACTIONABLE_DIRECTIONS.find((candidateDirection) => {
                const adjacentCoordinate = getCoordinateForDirection(selfPosition, candidateDirection);
                return adjacentCoordinate.x === targetCoordinate.x && adjacentCoordinate.y === targetCoordinate.y;
            }) ?? null
        );
    }

    export function getDirectionForActionTarget(
        selfPosition: Coordinate | null | undefined,
        game: Game | null,
        targetCoordinate: Coordinate,
    ): Direction | null {
        const directDirection = getDirectionForAdjacentTargetTile(selfPosition, targetCoordinate);
        const invalidGame = directDirection !== null || !selfPosition || !game;

        if (invalidGame || !isSanctuaryAt(game, targetCoordinate)) {
            return directDirection;
        }

        const sanctuaryCoordinates = getSanctuaryTileCoordinates(game, targetCoordinate);
        for (const sanctuaryCoordinate of sanctuaryCoordinates) {
            const sanctuaryDirection = getDirectionForAdjacentTargetTile(selfPosition, sanctuaryCoordinate);
            if (sanctuaryDirection !== null) {
                return sanctuaryDirection;
            }
        }

        return null;
    }

    export function hasActiveCombatSanctuaryBonus(player: Player | null): boolean {
        const sanctuaryBonus = player?.state.combatSanctuaryBonus;

        const isActive = sanctuaryBonus?.isActive ?? false;
        const turnsRemaining = sanctuaryBonus?.turnsRemaining ?? 0;

        return isActive || turnsRemaining > 0;
    }
}
