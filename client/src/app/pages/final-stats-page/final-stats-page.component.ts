import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { ChatService } from '@app/services/chat/chat.service';
import { GameService } from '@app/services/game/game.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { GameType } from '@common/enum/game-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

type EndStatsTab = 'chat' | 'journal';
type SortDirection = 'asc' | 'desc';
const SECONDS_PER_MINUTE = 60;

type PlayerStatsColumn = 'name' | 'hasLeftGame' | 'combats' | 'wins' | 'defeats' | 'healthLost' | 'damageDealt' | 'visitedTerrainPercentage';

interface PlayerStatsRow {
    readonly id: string;
    readonly name: string;
    readonly hasLeftGame: boolean;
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
    imports: [CommonModule, MatIconModule, NavBarComponent, ChatComponent],
})
export class FinalStatsPageComponent implements OnInit {
    private readonly chatService = inject(ChatService);
    private readonly gameService = inject(GameService);
    private readonly navigationService = inject(NavigationService);
    private readonly playerService = inject(PlayerService);
    private readonly sessionLeaveService = inject(SessionLeaveService);

    protected readonly game = this.gameService.getGame();
    protected readonly messages = this.chatService.messages;

    protected readonly activeTab = signal<EndStatsTab>('chat');
    protected readonly sortState = signal<SortState>({
        column: 'name',
        direction: 'asc',
    });

    protected readonly homeButtonOverride: NavBarButton = {
        icon: 'door_open',
        action: () => this.sessionLeaveService.leaveToHome(),
    };

    protected readonly playerRows = computed(() => {
        return this.game()?.players.map((player) => this.toPlayerStatsRow(player)) ?? [];
    });

    protected readonly sortedPlayerRows = computed(() => {
        const rows = [...this.playerRows()];
        const { column, direction } = this.sortState();
        const factor = direction === 'asc' ? 1 : -1;

        rows.sort((a, b) => {
            if (column === 'name') {
                return a.name.localeCompare(b.name, 'fr') * factor;
            }

            if (column === 'hasLeftGame') {
                return ((Number(a.hasLeftGame) - Number(b.hasLeftGame)) * factor) as number;
            }

            return ((a[column] as number) - (b[column] as number)) * factor;
        });

        return rows;
    });

    protected readonly gameDurationDisplay = computed(() => {
        const durationInSeconds = this.readGameNumericStat(this.game(), 'durationInSeconds', 'gameDurationInSeconds', 'duration');
        const minutes = Math.floor(durationInSeconds / SECONDS_PER_MINUTE)
            .toString()
            .padStart(2, '0');
        const seconds = Math.floor(durationInSeconds % SECONDS_PER_MINUTE)
            .toString()
            .padStart(2, '0');
        return `${minutes}:${seconds}`;
    });

    protected readonly totalTurns = computed(() => {
        return this.playerRows().reduce((acc, row) => {
            return acc + this.readPlayerNumericStatById(row.id, 'numberOfTurns', 'turnsPlayed');
        }, 0);
    });

    protected readonly globalVisitedTerrainPercentage = computed(() => {
        return this.readGameNumericStat(this.game(), 'visitedTerrainPercentage', 'visitedTilesPercentage', 'globalVisitedTerrainPercentage');
    });

    protected readonly usedSanctuariesPercentage = computed(() => {
        return this.readGameNumericStat(this.game(), 'usedSanctuariesPercentage', 'usedShrinesPercentage');
    });

    protected readonly manipulatedDoorsPercentage = computed(() => {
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
    }

    protected setActiveTab(tab: EndStatsTab): void {
        this.activeTab.set(tab);
    }

    protected sortBy(column: PlayerStatsColumn): void {
        const current = this.sortState();
        if (current.column !== column) {
            this.sortState.set({ column, direction: 'asc' });
            return;
        }

        this.sortState.set({
            column,
            direction: current.direction === 'asc' ? 'desc' : 'asc',
        });
    }

    protected getSortIndicator(column: PlayerStatsColumn): string {
        const current = this.sortState();
        if (current.column !== column) {
            return 'unfold_more';
        }
        return current.direction === 'asc' ? 'arrow_upward' : 'arrow_downward';
    }

    private toPlayerStatsRow(player: Player): PlayerStatsRow {
        const combats = this.readPlayerNumericStat(player, 'numberOfBattles', 'combats', 'totalBattles');
        const wins = this.readPlayerNumericStat(player, 'numberOfBattlesWon', 'wins', 'totalWins');
        const computedDefeats = combats - wins;
        const defeats = this.readPlayerNumericStat(player, 'numberOfBattlesLost', 'defeats', 'totalDefeats', computedDefeats);

        return {
            id: player.id,
            name: player.name,
            hasLeftGame: !!player.state.hasLeftGame,
            combats,
            wins,
            defeats: Math.max(0, defeats),
            healthLost: this.readPlayerNumericStat(player, 'totalHealthLost', 'healthLost'),
            damageDealt: this.readPlayerNumericStat(player, 'totalDamageDealt', 'healthDealt', 'damageInflicted'),
            visitedTerrainPercentage: this.readPlayerNumericStat(player, 'visitedTerrainPercentage', 'visitedTilesPercentage'),
        };
    }

    private readPlayerNumericStatById(playerId: string, ...keys: string[]): number {
        const player = this.game()?.players.find((gamePlayer) => gamePlayer.id === playerId);
        if (!player) {
            return 0;
        }
        return this.readPlayerNumericStat(player, ...keys);
    }

    private readPlayerNumericStat(player: Player, ...keys: (string | number)[]): number {
        let fallback = 0;
        const statKeys = [...keys];
        const maybeFallback = statKeys[statKeys.length - 1];
        if (typeof maybeFallback === 'number') {
            fallback = maybeFallback;
            statKeys.pop();
        }

        const dynamicPlayer = player as unknown as Record<string, unknown>;
        const dynamicState = (player.state ?? {}) as unknown as Record<string, unknown>;

        for (const key of statKeys as string[]) {
            const fromState = dynamicState[key];
            if (typeof fromState === 'number') {
                return fromState;
            }

            const fromPlayer = dynamicPlayer[key];
            if (typeof fromPlayer === 'number') {
                return fromPlayer;
            }
        }

        return fallback;
    }

    private readGameNumericStat(game: Game | null, ...keys: string[]): number {
        if (!game) {
            return 0;
        }
        const dynamicGame = game as unknown as Record<string, unknown>;
        for (const key of keys) {
            const value = dynamicGame[key];
            if (typeof value === 'number') {
                return value;
            }
        }
        return 0;
    }
}
