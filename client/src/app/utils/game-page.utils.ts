import { ACTIONABLE_DIRECTIONS, MOVEMENTS } from '@common/common.constants';
import { Direction } from '@common/enum/direction.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

// AI use disclaimer
// All logic was extracted from the GamePageComponent and put into separate functions with the use of AI
// The logic itself was not modified, except for some minor adjustments needed to make it work outside of the component context
// (e.g. passing parameters instead of using class properties).
export namespace GamePageUtils {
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

        const terrainAtPosition = game.gameMap.tiles.at(position.x)?.at(position.y)?.terrainType;
        return terrainAtPosition === MapTerrainType.OpenDoor || terrainAtPosition === MapTerrainType.ClosedDoor;
    }

    export function isSanctuaryAt(game: Game | null, position: Coordinate): boolean {
        if (!game) {
            return false;
        }

        const objectAtPosition = game.gameMap.tiles.at(position.x)?.at(position.y)?.object;
        if (!objectAtPosition) return false;
        if (objectAtPosition.type !== MapObjectType.CombatSanctuary && objectAtPosition.type !== MapObjectType.HealthSanctuary) return false;

        if (objectAtPosition.cooldown > 0) return false;

        return true;
    }

    export function hasEnemyAt(self: Player | null, adjacentPlayersByCoordinate: Map<string, Player>, targetCoordinate: Coordinate): boolean {
        const targetPlayer = getAdjacentPlayerAt(adjacentPlayersByCoordinate, targetCoordinate);
        if (!self || !targetPlayer) {
            return false;
        }

        const isSameTeam = self.team !== undefined && self.team === targetPlayer.team;
        return !isSameTeam;
    }

    export function getTransferTargetNameAt(
        self: Player | null,
        game: Game | null,
        targetCoordinate: Coordinate,
        adjacentPlayersByCoordinate: Map<string, Player>,
    ): string | null {
        if (!self || !game || game.gameMap.gameType !== GameType.Ctf) {
            return null;
        }

        const transferTarget = getAdjacentPlayerAt(adjacentPlayersByCoordinate, targetCoordinate);
        if (!transferTarget || !isEligibleTransferTarget(self, transferTarget)) {
            return null;
        }

        return transferTarget?.name ?? null;
    }

    export function isValidActionTarget(
        self: Player | null,
        game: Game | null,
        coordinate: Coordinate,
        adjacentPlayersByCoordinate: Map<string, Player>,
    ): boolean {
        const isActionnablePlayer =
            hasEnemyAt(self, adjacentPlayersByCoordinate, coordinate) ||
            getTransferTargetNameAt(self, game, coordinate, adjacentPlayersByCoordinate) !== null;
        const isActionnableTile = isDoorAt(game, coordinate) || isSanctuaryAt(game, coordinate);

        return isActionnablePlayer || isActionnableTile;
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
}
