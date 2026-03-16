/** AI Usage Declaration: Real-time avatar selection */
import { NgOptimizedImage } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { RetryJoinModalComponent } from '@app/components/lobby-page/retry-join-modal/retry-join-modal.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { StatRowComponent } from '@app/components/stat-row/stat-row.component';
import {
    GAME_STARTED_KICK_MESSAGE,
    MAX_AVATAR_ID,
    MIN_AVATAR_ID,
    PLAYER_CREATION_DEFAULT_STATS,
    PLAYER_CREATION_ERROR_MESSAGES,
    PLAYER_CREATION_FALLBACK_ERROR_MESSAGE,
    PLAYER_NOT_FOUND_MESSAGE,
    RANDOM_NAME_PREFIXES,
    RANDOM_NAME_SUFFIXES,
    RANDOM_PLAYER_NAME_MAX_SUFFIX_NUMBER,
} from '@app/constants/player-creation.constants';
import { BonusAttribute } from '@app/enums/bonus-attribute.enum';
import { StatDescriptions } from '@app/interfaces/player-page/stat-descriptions.interface';
import { StatSegment } from '@app/interfaces/player-page/stat-segment.interface';
import { AvatarSelectionService } from '@app/services/avatar-selection/avatar-selection.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { SocketService } from '@app/services/socket/socket.service';
import { MAX_PLAYER_NAME_LENGTH, MAX_PLAYER_STAT_VALUE, MIN_PLAYER_NAME_LENGTH, PLAYER_NAME_VALID_PATTERN } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Game, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo, PlayerStats } from '@common/interface/player.interface';
import { GameStateChangedPayload } from '@common/interface/socket-emit-payloads.interface';
import { map, switchMap } from 'rxjs/operators';
import { RetryJoinModalComponent } from '@app/components/lobby-page/retry-join-modal/retry-join-modal.component';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { GameStateChangedPayload } from '@common/interface/socket-emit-payloads.interface';

@Component({
    selector: 'app-player-creation-page',
    imports: [FormsModule, MatIconModule, MatTooltipModule, NavBarComponent, StatRowComponent, NgOptimizedImage, RetryJoinModalComponent],
    templateUrl: './player-creation-page.component.html',
    styleUrl: './player-creation-page.component.scss',
})
export class PlayerCreationPageComponent implements OnInit, OnDestroy {
    private readonly gameStyleOptions: GameStyle[] = [GameStyle.Offensive, GameStyle.Defensive];
    private readonly bonusAttributeOptions: BonusAttribute[] = [BonusAttribute.Health, BonusAttribute.Speed];

    private readonly route = inject(ActivatedRoute);
    private readonly queryParams = this.route.snapshot.queryParamMap;
    private navigationService = inject(NavigationService);
    private gameService = inject(GameService);
    private avatarSelectionService = inject(AvatarSelectionService);
    private playerService = inject(PlayerService);
    private lobbyService = inject(LobbyService);
    private popupMessageService = inject(PopupMessageService);
    private socketService = inject(SocketService);
    private sessionLeaveService = inject(SessionLeaveService);
    private readonly destroyRef = inject(DestroyRef);
    protected readonly gameStyle = GameStyle;
    protected readonly bonusAttribute = BonusAttribute;
    protected readonly avatars: number[] = Array.from({ length: MAX_AVATAR_ID }, (_, index) => index + MIN_AVATAR_ID);
    protected selectedBonus: BonusAttribute | null = null;
    protected usernameError: string = '';
    protected readonly maxUserNameLength: number = MAX_PLAYER_NAME_LENGTH;

    protected readonly gameId: string | null = this.queryParams.get('gameId');
    protected readonly mapId: string | null = this.queryParams.get('mapId');

    protected readonly isJoiner: boolean = this.gameId !== null;
    protected readonly takenAvatars = new Set<number>();

    private baseStats: PlayerStats = { ...PLAYER_CREATION_DEFAULT_STATS };

    private baseInfo: PlayerInfo = {
        id: '',
        stats: { ...this.baseStats },
        avatarIndex: -1,
        name: '',
    };

    protected currentStats: PlayerInfo = { ...this.baseInfo };
    protected readonly statDescriptions: StatDescriptions = {
        health: 'Vie: Points de vie. À 0 = défaite.',
        speed: 'Rapidité: Ordre de jeu + points de mouvement/tour.',
        attack: "Attaque: Force d'attaque en combat.",
        defense: 'Défense: Résistance aux attaques.',
    };
    private hasCreatedOrJoined = false;
    private isLocked = signal(false);
    protected isJoining = signal(false);
    protected readonly showRetryJoinModal = computed(() => this.isJoining() && this.isLocked());

    ngOnInit(): void {
        this.selectGameStyle(this.pickRandom(this.gameStyleOptions));
        this.selectBonus(this.pickRandom(this.bonusAttributeOptions));
        this.usernameError = '';

        if (!this.isJoiner || !this.gameId) return;

        this.avatarSelectionService.connect(this.gameId);
        const takenAvatars$ = this.avatarSelectionService.takenAvatars$;
        takenAvatars$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((avatars) => {
            this.takenAvatars.clear();
            avatars.forEach((avatar) => this.takenAvatars.add(avatar));
        });

        const onClosedGame$ = this.gameService.onClosedGame$;
        onClosedGame$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((payload) => {
            this.sessionLeaveService.leaveToHome(payload.reason);
        });

        this.gameService.onGameStateChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((payload) => this.handleGameStateChange(payload));
    }

    private handleGameStateChange(payload: GameStateChangedPayload): void {
        const game = payload.game;

        if (game.isStarted) {
            this.sessionLeaveService.leaveToHome(GAME_STARTED_KICK_MESSAGE);
            return;
        }

        if (this.hasCreatedOrJoined || this.isJoining()) return;

        this.updateLockState(game);
    }

    private updateLockState(game: Game): void {
        const isNowLocked = game.players.length >= game.maxPlayers || game.isStarted;
        if (isNowLocked && !this.isLocked()) {
            this.isLocked.set(true);
            if (this.isJoining()) {
                this.popupMessageService.showPopup(PLAYER_CREATION_ERROR_MESSAGES[ErrorType.Conflict]);
            }
        } else if (!isNowLocked && this.isLocked()) {
            this.isLocked.set(false);
        }
    }

    ngOnDestroy(): void {
        this.releaseSelectedAvatarIfNeeded();
        this.avatarSelectionService.disconnect();
    }

    protected selectAvatar(avatarId: number): void {
        if (this.isAvatarUnavailable(avatarId) || this.currentStats.avatarIndex === avatarId) return;

        if (this.isJoiner) {
            if (this.currentStats.avatarIndex >= MIN_AVATAR_ID) {
                this.avatarSelectionService.releaseAvatar(this.currentStats.avatarIndex);
            }
            this.avatarSelectionService.takeAvatar(avatarId);
        }

        this.currentStats.avatarIndex = avatarId;
    }

    protected isAvatarUnavailable(avatarId: number): boolean {
        return this.takenAvatars.has(avatarId) && this.currentStats.avatarIndex !== avatarId;
    }

    protected selectBonus(attribute: BonusAttribute): void {
        if (this.selectedBonus) {
            this.currentStats.stats[this.selectedBonus] = this.baseStats[this.selectedBonus];
        }
        this.selectedBonus = attribute;
        this.currentStats.stats[attribute] = this.baseStats[attribute] + 2;
    }

    protected selectGameStyle(mode: GameStyle): void {
        this.currentStats.stats.style = mode;
    }

    protected validateUsername(): void {
        const username = this.currentStats.name;
        if (!username || username.trim().length === 0) {
            this.usernameError = "Le nom d'utilisateur ne peut pas être vide.";
            return;
        }
        if (username.length < MIN_PLAYER_NAME_LENGTH) {
            this.usernameError = `Le nom d'utilisateur doit contenir au moins ${MIN_PLAYER_NAME_LENGTH} caractères.`;
            return;
        }
        if (username.length > this.maxUserNameLength) {
            this.usernameError = `Le nom d'utilisateur ne peut pas dépasser ${this.maxUserNameLength} caractères.`;
            return;
        }
        this.usernameError = PLAYER_NAME_VALID_PATTERN.test(username)
            ? ''
            : "Le nom d'utilisateur ne peut contenir que des lettres, chiffres et underscores.";
    }

    protected getStatArray(value: number, attribute: keyof PlayerStats, maxValue: number = MAX_PLAYER_STAT_VALUE): StatSegment[] {
        const array = [];
        const hasBonus = this.selectedBonus === attribute;
        const baseValue = hasBonus ? value - 2 : value;

        for (let i = 0; i < maxValue; i++) {
            if (i < baseValue) {
                array.push({ isFilled: true, isBonus: false });
            } else if (i < value) {
                array.push({ isFilled: true, isBonus: true });
            } else {
                array.push({ isFilled: false, isBonus: false });
            }
        }
        return array;
    }

    protected generateRandomPlayer(): void {
        this.selectBonus(this.pickRandom(this.bonusAttributeOptions));
        this.selectGameStyle(this.pickRandom(this.gameStyleOptions));
        this.usernameError = '';
        this.currentStats.name = this.generateRandomName();

        const availableAvatars = this.avatars.filter((avatarId) => this.isAvatarAvailable(avatarId));
        if (availableAvatars.length === 0) return;
        this.selectAvatar(this.pickRandom(availableAvatars));
    }

    private isAvatarAvailable(avatarId: number): boolean {
        return !this.takenAvatars.has(avatarId) || this.currentStats.avatarIndex === avatarId;
    }

    private pickRandom<T>(values: T[]): T {
        return values[Math.floor(Math.random() * values.length)];
    }

    private generateRandomName(): string {
        const prefix = RANDOM_NAME_PREFIXES[Math.floor(Math.random() * RANDOM_NAME_PREFIXES.length)];
        const suffix = RANDOM_NAME_SUFFIXES[Math.floor(Math.random() * RANDOM_NAME_SUFFIXES.length)];
        const number = Math.floor(Math.random() * RANDOM_PLAYER_NAME_MAX_SUFFIX_NUMBER);

        return `${prefix}${suffix}${number}`;
    }

    protected isCharacterValid(): boolean {
        const trimmedName = this.currentStats.name.trim();

        const hasSelections = this.currentStats.avatarIndex > 0 && this.currentStats.stats.style !== null;
        const isNameValid = this.usernameError === '' && trimmedName.length > 0;

        return hasSelections && isNameValid;
    }

    protected joinGame(): void {
        if (!this.isCharacterValid()) return;
        this.isJoining.set(true);

        const gameIdFromUrl = this.gameId;
        const mapIdFromUrl = this.mapId;

        if (this.isJoiner && gameIdFromUrl) {
            this.handleJoinGame(gameIdFromUrl);
        } else if (!this.isJoiner && mapIdFromUrl) {
            this.handleCreateGame(mapIdFromUrl);
        }
    }

    private handleCreateGame(mapIdFromUrl: string): void {
        this.gameService
            .createGame(this.currentStats, mapIdFromUrl)
            .pipe(
                switchMap((response) => {
                    const myId = response.player.id;
                    const gameId = response.gameId;

                    return this.gameService.getGameById(gameId).pipe(map((game) => ({ game, myId })));
                }),
            )
            .subscribe({
                next: ({ game, myId }) => this.finalizeNavigation(game, game.id, myId),
                error: (err) => this.handleApiError(err),
            });
    }

    private handleJoinGame(gameIdFromUrl: string): void {
        this.gameService
            .addPlayerToGame(gameIdFromUrl, this.currentStats)
            .pipe(
                switchMap((newPlayer: Player) => {
                    const myId = newPlayer.id;
                    return this.gameService.getGameById(gameIdFromUrl).pipe(map((game: GameInfo) => ({ game, myId })));
                }),
            )
            .subscribe({
                next: ({ game, myId }) => this.finalizeNavigation(game, game.id, myId),
                error: (err) => this.handleApiError(err),
            });
    }

    private finalizeNavigation(game: GameInfo, gameId: string, myId: string): void {
        const me = game.players.find((p) => p.id === myId);

        if (me) {
            this.hasCreatedOrJoined = true;
            this.playerService.setPlayer(me);
            this.lobbyService.setLobby(game);
            this.socketService.join(SocketEvents.JoinGameRoom, {
                gameId,
                playerId: myId,
            });
            this.socketService.join(SocketEvents.JoinGameLobbyRoom, { gameId });
            this.navigationService.goToLobby(gameId);
        } else {
            this.popupMessageService.showPopup(PLAYER_NOT_FOUND_MESSAGE);
            this.navigationService.goHome();
        }
    }

    private handleApiError(error: HttpErrorResponse): void {
        const errorType = error.error?.type as ErrorType;
        const message = PLAYER_CREATION_ERROR_MESSAGES[errorType] || PLAYER_CREATION_FALLBACK_ERROR_MESSAGE;
        this.popupMessageService.showPopup(message);
    }

    private releaseSelectedAvatarIfNeeded(): void {
        if (!this.isJoiner || this.hasCreatedOrJoined || this.currentStats.avatarIndex < MIN_AVATAR_ID) return;
        this.avatarSelectionService.releaseAvatar(this.currentStats.avatarIndex);
    }
}
