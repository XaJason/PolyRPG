import { NgOptimizedImage } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { StatRowComponent } from '@app/components/stat-row/stat-row.component';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { StatSegment } from '@app/interfaces/player-page/stat-segment.interface';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { MAX_NAME_LENGTH, MAX_VALUE, MIN_USERNAME_LENGTH, USERNAME_VALID_PATTERN } from '@common/constants';
import { BonusAttribute } from '@common/enum/bonus-attribute.enum';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo, PlayerStats } from '@common/interface/player.interface';
import { map, switchMap } from 'rxjs/operators';

const MIN_AVATAR_ID = 1;
const MAX_AVATAR_ID = 12;

const DEFAULT_HEALTH = 6;
const DEFAULT_SPEED = 6;
const DEFAULT_ATTACK = 4;
const DEFAULT_DEFENSE = 4;
const MAX_RANDOM_NAME_NUMBER = 999;

const ERROR_MESSAGES: Record<string, string> = {
    [ErrorType.NotFound]: "La partie spécifiée n'existe pas ou a été supprimée.",
    [ErrorType.Conflict]: 'Impossible de rejoindre : la partie est complète ou a déjà débuté.',
    [ErrorType.Validation]: 'Les informations fournies sont invalides (nom, avatar ou statistiques).',
    [ErrorType.Internal]: 'Une erreur interne du serveur est survenue. Veuillez réessayer plus tard.',
    [ErrorType.Forbidden]: "L'accès à cette partie est interdit.",
};

@Component({
    selector: 'app-player-creation-page',
    imports: [FormsModule, MatIconModule, MatTooltipModule, NavBarComponent, StatRowComponent, NgOptimizedImage],
    templateUrl: './player-creation-page.component.html',
    styleUrl: './player-creation-page.component.scss',
})
export class PlayerCreationPageComponent implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly queryParams = this.route.snapshot.queryParamMap;
    private navigationService = inject(NavigationService);
    private gameService = inject(GameService);
    private playerService = inject(PlayerService);
    private lobbyService = inject(LobbyService);
    private popupMessageService = inject(PopupMessageService);
    protected readonly gameStyle = GameStyle;
    protected readonly bonusAttribute = BonusAttribute;
    protected readonly avatars: number[] = Array.from({ length: MAX_AVATAR_ID }, (_, index) => index + MIN_AVATAR_ID);
    protected selectedBonus: BonusAttribute | null = null;
    protected usernameError: string = '';
    protected readonly maxUserNameLength: number = MAX_NAME_LENGTH;

    protected readonly gameId: string | null = this.queryParams.get('gameId');
    protected readonly mapId: string | null = this.queryParams.get('mapId');

    protected readonly isJoiner: boolean = this.gameId !== null;

    protected readonly navbarButtons: NavBarButton[] = [
        {
            icon: 'shuffle',
            label: 'Personnage aléatoire',
            action: () => this.generateRandomPlayer(),
        },
    ];

    private baseStats: PlayerStats = {
        health: DEFAULT_HEALTH,
        speed: DEFAULT_SPEED,
        attack: DEFAULT_ATTACK,
        defense: DEFAULT_DEFENSE,
        style: GameStyle.Offensive,
    };

    private baseInfo: PlayerInfo = {
        id: '',
        stats: { ...this.baseStats },
        avatarIndex: -1,
        name: '',
    };

    protected currentStats: PlayerInfo = { ...this.baseInfo };
    protected readonly statDescriptions = {
        health: 'Vie: Points de vie. À 0 = défaite.',
        speed: 'Rapidité: Ordre de jeu + points de mouvement/tour.',
        attack: "Attaque: Force d'attaque en combat.",
        defense: 'Défense: Résistance aux attaques.',
    };

    ngOnInit(): void {
        const modeOptions: GameStyle[] = [GameStyle.Offensive, GameStyle.Defensive];
        this.selectGameStyle(modeOptions[Math.floor(Math.random() * modeOptions.length)]);
        const bonusOptions: BonusAttribute[] = [BonusAttribute.Health, BonusAttribute.Speed];
        this.selectBonus(bonusOptions[Math.floor(Math.random() * bonusOptions.length)]);
        this.usernameError = '';
    }

    protected selectAvatar(avatarId: number): void {
        this.currentStats.avatarIndex = avatarId;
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
        if (username.length < MIN_USERNAME_LENGTH) {
            this.usernameError = `Le nom d'utilisateur doit contenir au moins ${MIN_USERNAME_LENGTH} caractères.`;
            return;
        }
        if (username.length > this.maxUserNameLength) {
            this.usernameError = `Le nom d'utilisateur ne peut pas dépasser ${this.maxUserNameLength} caractères.`;
            return;
        }
        if (USERNAME_VALID_PATTERN.test(username)) {
            this.usernameError = '';
        } else {
            this.usernameError = "Le nom d'utilisateur ne peut contenir que des lettres, chiffres et underscores.";
        }
    }

    protected getStatArray(value: number, attribute: keyof PlayerStats, maxValue: number = MAX_VALUE): StatSegment[] {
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

    private generateRandomPlayer(): void {
        this.currentStats.avatarIndex = this.avatars[Math.floor(Math.random() * this.avatars.length)];
        this.currentStats.name = this.generateRandomName();

        const bonusOptions: BonusAttribute[] = [BonusAttribute.Health, BonusAttribute.Speed];
        this.selectBonus(bonusOptions[Math.floor(Math.random() * bonusOptions.length)]);

        const modeOptions: GameStyle[] = [GameStyle.Offensive, GameStyle.Defensive];
        this.selectGameStyle(modeOptions[Math.floor(Math.random() * modeOptions.length)]);
        this.usernameError = '';
    }

    private generateRandomName(): string {
        const prefixes = ['MediumRare', 'Talented', 'Glorious', 'Cooked', 'Cracked', 'FeetLoving', 'Legendary', 'Lowkirken'];
        const suffixes = ['VibeCoder', 'Doomscroller', 'HEC_student', 'Gamer'];

        const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
        const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
        const number = Math.floor(Math.random() * MAX_RANDOM_NAME_NUMBER);

        return `${prefix}${suffix}${number}`;
    }

    protected isCharacterValid(): boolean {
        return (
            this.currentStats.avatarIndex !== null &&
            this.currentStats.stats.style !== null &&
            this.usernameError === '' &&
            this.currentStats.name.trim().length > 0
        );
    }

    protected joinGame(): void {
        if (!this.isCharacterValid()) return;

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
            this.playerService.setPlayer(me);
            this.lobbyService.setLobby(game);
            this.navigationService.goToLobby(gameId);
        } else {
            this.popupMessageService.showPopup('Impossible de retrouver le joueur.');
            this.navigationService.goHome();
        }
    }

    private handleApiError(error: HttpErrorResponse): void {
        const defaultMessage = 'Une erreur inattendue est survenue.';
        const errorType = error.error?.type as ErrorType;
        const message = ERROR_MESSAGES[errorType] || defaultMessage;
        this.popupMessageService.showPopup(message);
    }
}
