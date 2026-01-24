import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';

interface AvailableGame {
  id: number;
  name: string;
  mode: string;
  size: string;
  difficulty: string;
  image: string;
}

@Component({
  selector: 'app-game-creation',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './new-game-page.component.html',
  styleUrls: ['./new-game-page.component.css']
})
export class GameCreationComponent {
  hoveredGame: number | null = null;

  availableGames: AvailableGame[] = [
    { 
      id: 1, 
      name: 'Dragon Quest', 
      mode: 'PvP', 
      size: '4/6', 
      difficulty: 'Hard', 
      image: 'assets/game-bg-1.jpg' 
    },
    { 
      id: 2, 
      name: 'Forest Battle', 
      mode: 'Co-op', 
      size: '2/4', 
      difficulty: 'Medium', 
      image: 'assets/game-bg-2.jpg' 
    },
    { 
      id: 3, 
      name: 'Castle Siege', 
      mode: 'PvP', 
      size: '5/8', 
      difficulty: 'Hard', 
      image: 'assets/game-bg-3.jpg' 
    },
    { 
      id: 4, 
      name: 'Dungeon Crawl', 
      mode: 'Co-op', 
      size: '3/4', 
      difficulty: 'Easy', 
      image: 'assets/game-bg-4.jpg' 
    },
    { 
      id: 5, 
      name: 'Arena Masters', 
      mode: 'PvP', 
      size: '6/6', 
      difficulty: 'Medium', 
      image: 'assets/game-bg-5.jpg' 
    },
    { 
      id: 6, 
      name: 'Mystic Valley', 
      mode: 'Co-op', 
      size: '1/4', 
      difficulty: 'Easy', 
      image: 'assets/game-bg-6.jpg' 
    },
  ];

  constructor(private router: Router) {}

  goToHome(): void {
    this.router.navigate(['/']);
  }

  createGame(gameId: number): void {
    // Redirection vers une page dummy
    this.router.navigate(['/game-room', gameId]);
  }

  onGameHover(gameId: number): void {
    this.hoveredGame = gameId;
  }

  onGameLeave(): void {
    this.hoveredGame = null;
  }

  getDifficultyIcon(difficulty: string): string {
    switch(difficulty) {
      case 'Easy': return 'shield';
      case 'Medium': return 'sports_esports';
      case 'Hard': return 'swords';
      default: return 'help';
    }
  }
}
