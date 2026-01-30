import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NavigationService } from '@app/services/navigation.service';

const MIN_AVATAR_ID = 1;
const MAX_AVATAR_ID = 12;

const DEFAULT_HEALTH = 6;
const DEFAULT_SPEED = 6;
const DEFAULT_ATTACK = 4;
const DEFAULT_DEFENSE = 4;

const MAX_VALUE = 8;
const RANDOM_MULTIPLICATOR = 1000;
const MAX_USERNAME_LENGTH = 25;
const MIN_USERNAME_LENGTH = 3;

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
export class PlayerCreationComponent {
  readonly avatars: number[] = Array.from(
    { length: MAX_AVATAR_ID },
    (_, index) => index + MIN_AVATAR_ID,
  );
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
    health: 'Points de vie, détermine la survie en combat',
    speed: "Vitesse - détermine l'ordre des tours en combat",
    attack: 'Force - influence les dégâts infligés',
    defense: 'Défense - réduit les dégâts reçus',
  };

  constructor(private navigationService: NavigationService) {}

  goToHome(): void {
    this.navigationService.goHome();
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
  
  validateUsername(): void {
    const username = this.currentStats.name;
    if (!username || username.trim().length === 0) {
      this.usernameError = 'Le nom d\'utilisateur ne peut pas être vide.';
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
      this.usernameError = 'Le nom d\'utilisateur ne peut contenir que des lettres, chiffres et underscores.';
    }
  }

    selectBonus(attribute: BonusAttribute): void {
        if (this.selectedBonus) {
            this.currentStats.stats[this.selectedBonus] = this.baseStats[this.selectedBonus];
        }

        this.selectedBonus = attribute;
        this.currentStats.stats[attribute] = this.baseStats[attribute] + 2;
    }

    const modeOptions: GameStyle[] = [GameStyle.OFFENSIVE, GameStyle.DEFENSIVE];
    this.selectGameStyle(modeOptions[Math.floor(Math.random() * modeOptions.length)]);
    this.usernameError = '';
  }

  isCharacterValid(): boolean {
    return (
      this.currentStats.avatarNumber !== null &&
      this.currentStats.style !== null &&
      this.usernameError === '' &&
      this.currentStats.name.trim().length > 0
    );
  }

    // AI use declaration
    // Claude assisted in the development of this function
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
        this.currentStats.name = this.generateRandomName();

  joinGame(): void {
    if (this.isCharacterValid()) {
      this.navigationService.goToLobby();
    }
  }
}
