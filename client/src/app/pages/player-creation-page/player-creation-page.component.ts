import { NgOptimizedImage } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { StatRowComponent } from '@app/components/stat-row/stat-row.component';
import { NavigationService } from '@app/services/navigation.service';
import { MAX_USERNAME_LENGTH, MAX_VALUE, MIN_USERNAME_LENGTH, USERNAME_VALID_PATTERN } from '@common/constants';
import { BonusAttribute } from '@common/enum/bonus-attribute.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerInfo, PlayerStats } from '@common/interface/player.interface';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';

const MIN_AVATAR_ID = 1;
const MAX_AVATAR_ID = 12;

const DEFAULT_HEALTH = 6;
const DEFAULT_SPEED = 6;
const DEFAULT_ATTACK = 4;
const DEFAULT_DEFENSE = 4;
const MAX_RANDOM_NAME_NUMBER = 1000;

interface StatSegment {
    isFilled: boolean;
    isBonus: boolean;
}

@Component({
    selector: 'app-player-creation',
    imports: [FormsModule, MatIconModule, MatTooltipModule, NgOptimizedImage, NavBarComponent, StatRowComponent],
    templateUrl: './player-creation-page.component.html',
    styleUrl: './player-creation-page.component.scss',
})
export class PlayerCreationComponent implements OnInit {
    private navigationService = inject(NavigationService);

    readonly gameStyle = GameStyle;
    readonly bonusAttribute = BonusAttribute;
    readonly maxUsernameLength = MAX_USERNAME_LENGTH;
    readonly avatars: number[] = Array.from({ length: MAX_AVATAR_ID }, (_, index) => index + MIN_AVATAR_ID);
    selectedBonus: BonusAttribute | null = null;
    usernameError: string = '';

    readonly navbarButtons: NavBarButton[] = [
        {
            icon: 'shuffle',
            label: 'Personnage aléatoire',
            action: () => this.generateRandomPlayer(),
        },
    ];

    baseStats: PlayerStats = {
        health: DEFAULT_HEALTH,
        speed: DEFAULT_SPEED,
        attack: DEFAULT_ATTACK,
        defense: DEFAULT_DEFENSE,
    };

    baseInfo: PlayerInfo = {
        stats: { ...this.baseStats },
        avatarNumber: null,
        style: GameStyle.Offensive,
        name: '',
    };

    currentStats: PlayerInfo = { ...this.baseInfo };
    readonly statDescriptions = {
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
        if (USERNAME_VALID_PATTERN.test(username)) {
            this.usernameError = '';
        } else {
            this.usernameError = "Le nom d'utilisateur ne peut contenir que des lettres, chiffres et underscores.";
        }
    }

    getStatArray(value: number, attribute: keyof PlayerStats, maxValue: number = MAX_VALUE): StatSegment[] {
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
        this.currentStats.name = this.generateRandomName();

        const bonusOptions: BonusAttribute[] = [BonusAttribute.Health, BonusAttribute.Speed];
        this.selectBonus(bonusOptions[Math.floor(Math.random() * bonusOptions.length)]);

        const modeOptions: GameStyle[] = [GameStyle.Offensive, GameStyle.Defensive];
        this.selectGameStyle(modeOptions[Math.floor(Math.random() * modeOptions.length)]);
        this.usernameError = '';
    }

    private generateRandomName(): string {
        const prefixes = ['MediumRare', 'Talented', 'Glorious', 'Cooked', 'Cracked', 'FeetLoving', 'Legendary'];
        const suffixes = ['Diddler', 'DostoevskyCharacter', 'VibeCoder', 'Doomscroller', 'HEC_student', 'Gamer'];

        const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
        const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
        const number = Math.floor(Math.random() * MAX_RANDOM_NAME_NUMBER);

        return `${prefix}${suffix}${number}`;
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
