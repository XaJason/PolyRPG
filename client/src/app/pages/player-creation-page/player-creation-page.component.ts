/** AI Usage Declaration: Real-time avatar selection */
import { NgOptimizedImage } from '@angular/common';
import { Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { RetryJoinModalComponent } from '@app/components/lobby-page/retry-join-modal/retry-join-modal.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { StatRowComponent } from '@app/components/stat-row/stat-row.component';
import {
    GAME_STARTED_KICK_MESSAGE,
    PLAYER_CREATION_DEFAULT_SPECS,
    RANDOM_NAME_PREFIXES,
    RANDOM_NAME_SUFFIXES,
    RANDOM_PLAYER_NAME_MAX_SUFFIX_NUMBER,
} from '@app/constants/player-creation.constants';
import { BonusAttribute } from '@app/enums/bonus-attribute.enum';
import { StatDescriptions } from '@app/interfaces/player-page/stat-descriptions.interface';
import { StatSegment } from '@app/interfaces/player-page/stat-segment.interface';
import { PlayerCreationFlowService } from '@app/services/player-creation/player-creation-flow.service';
import { pickRandomValue } from '@app/utils/random.utils';
import {
    MAX_PLAYER_AVATAR_INDEX,
    MAX_PLAYER_NAME_LENGTH,
    MAX_PLAYER_STAT_VALUE,
    MIN_PLAYER_AVATAR_INDEX,
    MIN_PLAYER_NAME_LENGTH,
    PLAYER_NAME_VALID_PATTERN,
    PLAYER_SPEC_BONUS_VALUE,
} from '@common/common.constants';
import { GameStyle } from '@common/enum/game-style.enum';
import { Game, GameInfo } from '@common/interface/game.interface';
import { PlayerInfo, PlayerSpecs } from '@common/interface/player.interface';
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
    private readonly missingAvatarAndNameTooltip = 'Select an avatar and enter a valid player name to continue.';
    private readonly missingAvatarTooltip = 'Select an avatar to continue.';
    private readonly missingNameTooltip = 'Enter a player name to continue.';
    private readonly invalidNameTooltip = 'Enter a valid player name to continue.';
    private readonly genericDisabledTooltip = 'Complete character setup to continue.';

    private readonly route = inject(ActivatedRoute);
    private readonly playerCreationFlowService = inject(PlayerCreationFlowService);
    private readonly queryParams = this.route.snapshot.queryParamMap;
    private readonly destroyRef = inject(DestroyRef);
    protected readonly gameStyle = GameStyle;
    protected readonly bonusAttribute = BonusAttribute;
    protected readonly avatars: number[] = Array.from({ length: MAX_PLAYER_AVATAR_INDEX }, (_, index) => index + MIN_PLAYER_AVATAR_INDEX);
    protected selectedBonus: BonusAttribute | null = null;
    protected usernameError: string = '';
    protected readonly maxUserNameLength: number = MAX_PLAYER_NAME_LENGTH;

    private readonly gameId: string | null = this.queryParams.get('gameId');
    protected readonly mapId: string | null = this.queryParams.get('mapId');

    protected readonly isJoiner: boolean = this.gameId !== null;
    protected readonly takenAvatars = new Set<number>();

    private baseSpecs: PlayerSpecs = { ...PLAYER_CREATION_DEFAULT_SPECS };

    private baseInfo: PlayerInfo = {
        id: '',
        specs: { ...this.baseSpecs },
        stats: {
            numberOfTurns: 0,
            numberOfBattles: 0,
            numberOfBattlesWon: 0,
            numberOfBattlesLost: 0,
            totalHealthLost: 0,
            totalDamageDealt: 0,
            visitedTilesPercentage: 0,
        },
        avatarIndex: -1,
        name: '',
        isVirtual: false,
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
        this.selectGameStyle(pickRandomValue(this.gameStyleOptions));
        this.selectBonus(pickRandomValue(this.bonusAttributeOptions));
        this.usernameError = '';

        if (!this.isJoiner || !this.gameId) return;

        this.playerCreationFlowService.initializeJoinerSession(
            this.gameId,
            this.destroyRef,
            (avatars) => {
                this.takenAvatars.clear();
                avatars.forEach((avatar) => this.takenAvatars.add(avatar));
            },
            (payload) => this.handleGameStateChange(payload),
        );
    }

    private handleGameStateChange(payload: GameStateChangedPayload): void {
        const game = payload.game;

        if (game.isStarted) {
            this.playerCreationFlowService.leaveToHome(GAME_STARTED_KICK_MESSAGE);
            return;
        }

        if (this.hasCreatedOrJoined || this.isJoining()) return;

        this.updateLockState(game);
    }

    private updateLockState(game: Game): void {
        const isNowLocked = game.players.length >= game.maxPlayers || game.isStarted;

        if (isNowLocked === this.isLocked()) return;

        this.isLocked.set(isNowLocked);
    }

    ngOnDestroy(): void {
        this.playerCreationFlowService.cleanupJoinerSession(this.isJoiner, this.hasCreatedOrJoined, this.currentStats.avatarIndex);
    }

    protected selectAvatar(avatarId: number): void {
        if (this.isAvatarUnavailable(avatarId) || this.currentStats.avatarIndex === avatarId) return;

        if (this.isJoiner) {
            this.playerCreationFlowService.syncAvatarSelection(this.currentStats.avatarIndex, avatarId);
        }

        this.currentStats.avatarIndex = avatarId;
    }

    protected isAvatarUnavailable(avatarId: number): boolean {
        return this.takenAvatars.has(avatarId) && this.currentStats.avatarIndex !== avatarId;
    }

    protected selectBonus(attribute: BonusAttribute): void {
        if (this.selectedBonus) {
            this.currentStats.specs[this.selectedBonus] = this.baseSpecs[this.selectedBonus];
        }
        this.selectedBonus = attribute;
        this.currentStats.specs[attribute] = this.baseSpecs[attribute] + PLAYER_SPEC_BONUS_VALUE;
    }

    protected selectGameStyle(mode: GameStyle): void {
        this.currentStats.specs.style = mode;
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

    protected getStatArray(value: number, attribute: keyof PlayerSpecs, maxValue: number = MAX_PLAYER_STAT_VALUE): StatSegment[] {
        const array: StatSegment[] = [];
        const hasBonus = this.selectedBonus === attribute;
        const baseValue = hasBonus ? value - PLAYER_SPEC_BONUS_VALUE : value;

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
        this.selectBonus(pickRandomValue(this.bonusAttributeOptions));
        this.selectGameStyle(pickRandomValue(this.gameStyleOptions));
        this.usernameError = '';
        this.currentStats.name = this.generateRandomName();

        const availableAvatars = this.avatars.filter((avatarId) => this.isAvatarAvailable(avatarId));
        if (availableAvatars.length === 0) return;
        this.selectAvatar(pickRandomValue(availableAvatars));
    }

    private isAvatarAvailable(avatarId: number): boolean {
        return !this.takenAvatars.has(avatarId) || this.currentStats.avatarIndex === avatarId;
    }

    private generateRandomName(): string {
        const prefix = pickRandomValue(RANDOM_NAME_PREFIXES);
        const suffix = pickRandomValue(RANDOM_NAME_SUFFIXES);
        const number = Math.floor(Math.random() * RANDOM_PLAYER_NAME_MAX_SUFFIX_NUMBER);

        return `${prefix}${suffix}${number}`;
    }

    protected isCharacterValid(): boolean {
        const trimmedName = this.currentStats.name.trim();

        const hasSelections = this.currentStats.avatarIndex > 0 && this.currentStats.specs.style !== null;
        const isNameValid = this.usernameError === '' && trimmedName.length > 0;

        return hasSelections && isNameValid;
    }

    protected getJoinActionDisabledTooltip(): string {
        if (this.isCharacterValid()) {
            return '';
        }

        const hasAvatarSelected = this.currentStats.avatarIndex > 0;
        const trimmedName = this.currentStats.name.trim();
        const hasName = trimmedName.length > 0;

        if (!hasAvatarSelected && !hasName) {
            return this.missingAvatarAndNameTooltip;
        }

        if (!hasAvatarSelected) {
            return this.missingAvatarTooltip;
        }

        if (!hasName) {
            return this.missingNameTooltip;
        }

        return this.usernameError ? this.invalidNameTooltip : this.genericDisabledTooltip;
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
        this.playerCreationFlowService.createGame(this.currentStats, mapIdFromUrl).subscribe({
            next: ({ game, myId }) => this.handleNavigationSuccess(game, myId),
            error: (err) => this.playerCreationFlowService.showPlayerCreationError(err),
        });
    }

    private handleJoinGame(gameIdFromUrl: string): void {
        this.playerCreationFlowService.joinGame(gameIdFromUrl, this.currentStats).subscribe({
            next: ({ game, myId }) => this.handleNavigationSuccess(game, myId),
            error: (err) => this.playerCreationFlowService.showPlayerCreationError(err),
        });
    }

    private handleNavigationSuccess(game: GameInfo, myId: string): void {
        this.hasCreatedOrJoined = this.playerCreationFlowService.finalizeNavigation(game, myId);
    }
}
