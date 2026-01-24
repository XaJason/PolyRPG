import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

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
  styleUrls: ['./player-creation-page.component.css']
})
export class PlayerCreationComponent {

  avatars: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  selectedBonus: BonusAttribute | null = null;

  baseStats: PlayerStats = {
    health: 6,
    speed: 6,
    attack: 4,
    defense: 4
  };    

  baseInfo: PlayerInfo = {
    stats: { ...this.baseStats },
    avatarNumber: null,
    style: GameStyle.OFFENSIVE,
    name: ''
  };

  currentStats: PlayerInfo = { ...this.baseInfo };
  statDescriptions = {
    health: 'Health points - determines how much damage you can take',
    speed: 'Speed - determines turn order in combat',
    attack: 'Attack power - influences damage dealt',
    defense: 'Defense - reduces incoming damage'
  };

  constructor(private router: Router) {}

  goToHome(): void {
    this.router.navigate(['/']);
  }

  selectAvatar(avatarId: number): void {
    this.currentStats.avatarNumber = avatarId;
  }

  selectBonus(attribute: BonusAttribute): void {
    // Reset previous bonus if any
    if (this.selectedBonus) {
      this.currentStats.stats[this.selectedBonus] = this.baseStats[this.selectedBonus];
    }

    // Apply new bonus
    this.selectedBonus = attribute;
    this.currentStats.stats[attribute] = this.baseStats[attribute] + 2;
  }

  selectGameStyle(mode: GameStyle): void {
    this.currentStats.style = mode;
  }

  // AI generated function to create stat array for display
  // Each stat is going to be displayed as a series of filled and unfilled boxes
  // with distinction for bonus points
  getStatArray(
    value: number,
    attribute: BonusAttribute,
    maxValue: number = 8
    ): { isFilled: boolean; isBonus: boolean }[] {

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

    const bonusOptions: BonusAttribute[] = [
       'health',
       'speed',
       'attack',
       'defense'
    ];
    this.selectBonus(bonusOptions[Math.floor(Math.random() * bonusOptions.length)]);

    const modeOptions: GameStyle[] = [GameStyle.OFFENSIVE, GameStyle.DEFENSIVE];
    this.selectGameStyle(modeOptions[Math.floor(Math.random() * modeOptions.length)]);
  }

  private generateRandomName(): string {
    const prefixes = ['MediumRare', 'Talented', 'Glorious', 'Cooked', 'Cracked', 'FeetLoving', 'Legendary'];
    const suffixes = ['Diddler', 'DostoevskyCharacter', 'VibeCoder', 'Doomscroller', 'HEC_student', 'Gamer'];
    
    const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
    const number = Math.floor(Math.random() * 1000);
    
    return `${prefix}${suffix}${number}`;
  }

  joinGame(): void {
    // To be implemented: logic to join the game with the created player
  }
}