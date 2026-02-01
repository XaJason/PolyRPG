import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationService } from '@app/services/navigation.service';
import { MAX_USERNAME_LENGTH, MAX_VALUE, MIN_USERNAME_LENGTH } from '@common/constants';

const MIN_AVATAR_ID = 1;
const MAX_AVATAR_ID = 12;

const DEFAULT_HEALTH = 6;
const DEFAULT_SPEED = 6;
const DEFAULT_ATTACK = 4;
const DEFAULT_DEFENSE = 4;
const MAX_RANDOM_NAME_NUMBER = 10000;

const AVATAR_GRID_COLUMNS = 6;

enum GameStyle {
    OFFENSIVE,
    DEFENSIVE,
}

interface PlayerStats {
    health: number;
    speed: number;
    attack: number;
    defense: number;
}

interface PlayerInfo {
    stats: PlayerStats;
    avatarNumber: number | null;
    style: GameStyle | null;
    name: string;
}

type BonusAttribute = 'health' | 'speed' | 'attack' | 'defense';

@Component({
    selector: 'app-player-creation',
    standalone: true,
    imports: [CommonModule, FormsModule, MatIconModule, MatTooltipModule],
    templateUrl: './player-creation-page.component.html',
    styleUrls: ['./player-creation-page.component.scss'],
})
export class PlayerCreationComponent implements OnInit {
    readonly avatars: number[] = Array.from({ length: MAX_AVATAR_ID }, (_, index) => index + MIN_AVATAR_ID);
    selectedBonus: BonusAttribute | null = null;
    usernameError: string = '';

    baseStats: PlayerStats = {
        health: DEFAULT_HEALTH,
        speed: DEFAULT_SPEED,
        attack: DEFAULT_ATTACK,
        defense: DEFAULT_DEFENSE,
    };

    baseInfo: PlayerInfo = {
        stats: { ...this.baseStats },
        avatarNumber: null,
        style: GameStyle.OFFENSIVE,
        name: '',
    };

    currentStats: PlayerInfo = { ...this.baseInfo };
    readonly statDescriptions = {
        health: 'Vie: nombre de points de vie du personnage.',
        speed: 'Rapidité: ordre des tours et points de mouvement par tour.',
        attack: 'Attaque: force avec laquelle une attaque est faite (D4 ou D6).',
        defense: "Défense: capacité à bloquer l'attaque (D4 ou D6).",
    };

    constructor(private navigationService: NavigationService) {}

    ngOnInit(): void {
        const modeOptions: GameStyle[] = [GameStyle.OFFENSIVE, GameStyle.DEFENSIVE];
        this.selectGameStyle(modeOptions[Math.floor(Math.random() * modeOptions.length)]);
        this.usernameError = '';
    }

    goToHome(): void {
        this.navigationService.goHome();
    }

    /** Display order for the avatar grid. When a back-row avatar (1–6) is selected, it is swapped with its front-row counterpart (7–12) so it appears in the front row. */
    get displayAvatars(): number[] {
        const order = [...this.avatars];
        const selected = this.currentStats.avatarNumber;
        if (selected != null && selected >= 1 && selected <= AVATAR_GRID_COLUMNS) {
            const col = selected - 1;
            const backIdx = col;
            const frontIdx = AVATAR_GRID_COLUMNS + col;
            [order[backIdx], order[frontIdx]] = [order[frontIdx], order[backIdx]];
        }
        return order;
    }

    selectAvatar(avatarId: number): void {
        this.currentStats.avatarNumber = avatarId;
    }

    selectBonus(attribute: BonusAttribute): void {
        if (this.selectedBonus) {
            this.currentStats.stats[this.selectedBonus] = this.baseStats[this.selectedBonus];
        }
        this.selectedBonus = attribute;
        this.currentStats.stats[attribute] = this.baseStats[attribute] + 2;
    }

    selectGameStyle(mode: GameStyle): void {
        this.currentStats.style = mode;
    }

    validateUsername(): void {
        const username = this.currentStats.name;
        if (!username || username.trim().length === 0) {
            this.usernameError = "Le nom d'utilisateur ne peut pas être vide.";
            return;
        }
        if (username.length < MIN_USERNAME_LENGTH) {
            this.usernameError = `Le nom d'utilisateur doit contenir au moins ${MIN_USERNAME_LENGTH} caractères.`;
            return;
        }
        if (username.length > MAX_USERNAME_LENGTH) {
            this.usernameError = `Le nom d'utilisateur ne peut pas dépasser ${MAX_USERNAME_LENGTH} caractères.`;
            return;
        }
        if (/^[A-Za-z0-9_]+$/.test(username)) {
            this.usernameError = '';
        } else {
            this.usernameError = "Le nom d'utilisateur ne peut contenir que des lettres, chiffres et underscores.";
        }
    }

    getStatArray(value: number, attribute: BonusAttribute, maxValue: number = MAX_VALUE): { isFilled: boolean; isBonus: boolean }[] {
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

    generateRandomPlayer(): void {
        this.currentStats.avatarNumber = this.avatars[Math.floor(Math.random() * this.avatars.length)];
        this.currentStats.name = `Player${Math.floor(Math.random() * MAX_RANDOM_NAME_NUMBER)}`;
    }

    isCharacterValid(): boolean {
        return (
            this.currentStats.avatarNumber !== null &&
            this.currentStats.style !== null &&
            this.usernameError === '' &&
            this.currentStats.name.trim().length > 0
        );
    }

    joinGame(): void {
        if (this.isCharacterValid()) {
            this.navigationService.goToLobby();
        }
    }
}
