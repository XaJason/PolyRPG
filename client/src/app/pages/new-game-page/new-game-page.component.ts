import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { GameService } from '@app/services/game.service';
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
  selector: 'app-game-creation',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  templateUrl: './new-game-page.component.html',
  styleUrls: ['./new-game-page.component.css']
})
export class GameCreationComponent implements OnInit {
  hoveredGame: string | null = null;
  games: GameMapInfo[] = [];
  availableGames: GameMapInfo[] = [];

  constructor(
    private router: Router,
    private gameService: GameService
  ) {}

  ngOnInit(): void {
    this.loadGames();
  }

  loadGames(): void {
    this.gameService.getAllGames().subscribe({
      next: (data) => {
        this.availableGames = data.filter(game => game.visibility);
      }
    });
  }

  filterGames(searchTerm: string): void {
    this.availableGames = this.games.filter(game => game.visibility);
  }

  goToHome(): void {
    this.router.navigate(['/']);
  }

  createGame(gameId: string): void {
    this.router.navigate(['/game-room', gameId]);
  }

  onGameHover(gameId: string): void {
    this.hoveredGame = gameId;
  }

  onGameLeave(): void {
    this.hoveredGame = null;
  }

  // getGameImage(game: GameMapInfo): string {
  //   return gameTypeImages[game.gameType?.toLowerCase()] || gameTypeImages['default'];
  // }
}