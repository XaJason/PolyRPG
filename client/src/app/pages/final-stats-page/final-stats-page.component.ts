import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MessagesComponent } from '@app/components/messages/messages.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import {
    DEFAULT_LOCALE,
    END_STATS_TAB,
    EndStatsTab,
    HOME_BUTTON_ICON,
    PLAYER_STATS_COLUMN,
    PlayerStatsColumn,
    SORT_DIRECTION,
    SORT_ICON,
    SortDirection,
} from '@app/constants/final-stats-page.constants';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { ChatService } from '@app/services/chat/chat.service';
import { LogsService } from '@app/services/game-logs/logs.service';
import { GameService } from '@app/services/game/game.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { GameMapUtils } from '@app/utils/game-map.utils';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface PlayerStatsRow {
    readonly id: string;
    readonly name: string;
    readonly hasLeftGame: boolean;
    readonly turns: number;
    readonly combats: number;
    readonly wins: number;
    readonly defeats: number;
    readonly healthLost: number;
    readonly damageDealt: number;
    readonly visitedTerrainPercentage: number;
}

interface SortState {
    readonly column: PlayerStatsColumn;
    readonly direction: SortDirection;
}

@Component({
    selector: 'app-final-stats-page',
    templateUrl: './final-stats-page.component.html',
    styleUrl: './final-stats-page.component.scss',
    imports: [CommonModule, MatIconModule, NavBarComponent, MessagesComponent],
})
export class FinalStatsPageComponent implements OnInit {
    private readonly chatService = inject(ChatService);
    private readonly gameService = inject(GameService);
    private readonly logsService = inject(LogsService);
    private readonly navigationService = inject(NavigationService);
    private readonly playerService = inject(PlayerService);
    private readonly sessionLeaveService = inject(SessionLeaveService);

    protected readonly game = this.gameService.getGame();
    protected readonly playerStatsColumn = PLAYER_STATS_COLUMN;

    protected readonly activeTab = signal<EndStatsTab>(END_STATS_TAB.chat);
    protected readonly sortState = signal<SortState>({
        column: PLAYER_STATS_COLUMN.name,
        direction: SORT_DIRECTION.asc,
    });

    protected readonly homeButtonOverride: NavBarButton = {
        id: 0,
        icon: HOME_BUTTON_ICON,
        action: () => this.sessionLeaveService.leaveToHome(),
    };

    protected readonly playerRows = computed(() => {
        return this.game()?.players.map((player) => this.toPlayerStatsRow(player)) ?? [];
    });

    protected readonly sortedPlayerRows = computed(() => {
        const rows = [...this.playerRows()];
        const { column, direction } = this.sortState();
        const factor = direction === SORT_DIRECTION.asc ? 1 : -1;

        rows.sort((a, b) => {
            if (column === PLAYER_STATS_COLUMN.name) {
                return a.name.localeCompare(b.name, DEFAULT_LOCALE) * factor;
            }

            if (column === PLAYER_STATS_COLUMN.hasLeftGame) {
                return ((Number(a.hasLeftGame) - Number(b.hasLeftGame)) * factor) as number;
            }

            return ((a[column] as number) - (b[column] as number)) * factor;
        });

        return rows;
    });

    protected readonly gameDurationDisplay = this.gameService.formattedGameDuration;

    protected readonly totalTurns = computed(() => {
        return this.playerRows().reduce((acc, row) => {
            return acc + row.turns;
        }, 0);
    });

    protected readonly globalVisitedTerrainPercentage = computed(() => {
        return this.readGameNumericStat(
            this.game(),
            'visitedTerrainPercentage',
            'visitedTilesPercentage',
            'globalVisitedTerrainPercentage',
            'globalVisitedTilesPercentage',
        );
    });

    protected readonly usedSanctuariesPercentage = computed(() => {
        const map = this.game()?.gameMap;
        if (map === undefined) return;

        if (
            !GameMapUtils.containsObjectType(map, MapObjectType.CombatSanctuary) &&
            !GameMapUtils.containsObjectType(map, MapObjectType.HealthSanctuary)
        )
            return;

        return this.readGameNumericStat(this.game(), 'usedSanctuariesPercentage', 'usedShrinesPercentage');
    });

    protected readonly manipulatedDoorsPercentage = computed(() => {
        const map = this.game()?.gameMap;
        if (map === undefined) return;

        if (!GameMapUtils.containsTerrainType(map, MapTerrainType.ClosedDoor) && !GameMapUtils.containsTerrainType(map, MapTerrainType.OpenDoor))
            return;

        return this.readGameNumericStat(this.game(), 'manipulatedDoorsPercentage', 'usedDoorsPercentage');
    });

    protected readonly hasCtfGlobalStat = computed(() => {
        return this.game()?.gameMap.gameType === GameType.Ctf;
    });

    protected readonly flagHoldersCount = computed(() => {
        return this.readGameNumericStat(this.game(), 'distinctFlagHoldersCount', 'flagHoldersCount');
    });

    ngOnInit(): void {
        const game = this.game();
        const selfPlayer = this.playerService.getPlayer();
        if (!game || !selfPlayer) {
            this.navigationService.goHome();
            return;
        }

        this.chatService.initialize(game.id);
        this.logsService.initialize(game.id);
    }

    protected setActiveTab(tab: EndStatsTab): void {
        this.activeTab.set(tab);
    }

    protected sortBy(column: PlayerStatsColumn): void {
        const current = this.sortState();
        if (current.column !== column) {
            this.sortState.set({ column, direction: SORT_DIRECTION.asc });
            return;
        }

        this.sortState.set({
            column,
            direction: current.direction === SORT_DIRECTION.asc ? SORT_DIRECTION.desc : SORT_DIRECTION.asc,
        });
    }

    protected getSortIndicator(column: PlayerStatsColumn): string {
        const current = this.sortState();
        if (current.column !== column) {
            return SORT_ICON.none;
        }
        return current.direction === SORT_DIRECTION.asc ? SORT_ICON.asc : SORT_ICON.desc;
    }

    private toPlayerStatsRow(player: Player): PlayerStatsRow {
        const wins = this.readPlayerNumericStat(player, 'numberOfBattlesWon', 'wins', 'totalWins');
        const defeats = this.readPlayerNumericStat(player, 'numberOfBattlesLost', 'defeats', 'totalDefeats');
        const combats = this.readPlayerNumericStat(player, 'numberOfBattles');

        return {
            id: player.id,
            name: player.name,
            hasLeftGame: !!player.state.hasLeftGame,
            turns: this.readPlayerNumericStat(player, 'numberOfTurns', 'turnsPlayed'),
            combats,
            wins,
            defeats: Math.max(0, defeats),
            healthLost: this.readPlayerNumericStat(player, 'totalHealthLost', 'healthLost'),
            damageDealt: this.readPlayerNumericStat(player, 'totalDamageDealt', 'healthDealt', 'damageInflicted'),
            visitedTerrainPercentage: this.readPlayerNumericStat(player, 'visitedTerrainPercentage', 'visitedTilesPercentage'),
        };
    }

    private readPlayerNumericStat(player: Player, ...keys: (string | number)[]): number {
        let fallback = 0;
        const statKeys = [...keys];
        const maybeFallback = statKeys[statKeys.length - 1];
        if (typeof maybeFallback === 'number') {
            fallback = maybeFallback;
            statKeys.pop();
        }

        for (const key of statKeys as string[]) {
            const value = this.readFirstNumericProperty([player.state, player.stats, player], key);

            if (value !== null) {
                return value;
            }
        }

        return fallback;
    }

    private readGameNumericStat(game: Game | null, ...keys: string[]): number {
        if (!game) {
            return 0;
        }

        for (const key of keys) {
            const value = this.readFirstNumericProperty([game.stats, game], key);
            if (value !== null) {
                return value;
            }
        }
        return 0;
    }

    // AI Declaration: This method was extracted by AI to remove repeated code patterns to read numeric stats from both player and game objects
    private readFirstNumericProperty(sources: readonly object[], key: string): number | null {
        for (const source of sources) {
            const value = this.readNumericProperty(source, key);
            if (value !== null) {
                return value;
            }
        }
        return null;
    }

    // AI Declaration: This method was extracted by AI to removed repeated code patterns to parse numeric stats from both player and game objects
    private readNumericProperty(source: object, key: string): number | null {
        const sourceRecord = source as Record<string, unknown>;
        if (!Object.prototype.hasOwnProperty.call(sourceRecord, key)) {
            return null;
        }

        const value = sourceRecord[key];
        return typeof value === 'number' && Number.isFinite(value) ? value : null;
    }
}
