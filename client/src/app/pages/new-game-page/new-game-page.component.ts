import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Router } from '@angular/router';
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
  availableGames: Map<string, string> = new Map();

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
        this.games = data;
        this.filterGames();
        this.fetchImages();
      }
    });
  }

  filterGames(): void {
    this.games = this.games.filter(game => game.visibility);
  }

  fetchImages(): void {
    for (const game of this.games) {
      this.gameService.getMapPreview(game.id).subscribe({
        next: (imageData) => {
          if (imageData.previewImage) {
            this.availableGames.set(game.id, imageData.previewImage);
          }
        },
        error: (error) => {
          console.error(`Failed to load preview for game ${game.id}`);
        }
      });
    }
  }

  loadImage(gameId: string): string {
    return this.availableGames.get(gameId) || '';
  }

  goToHome(): void {
    this.router.navigate(['/']);
  }

  createGame(gameId: string): void {
    this.router.navigate(['/player']);
  }

  onGameHover(gameId: string): void {
    this.hoveredGame = gameId;
  }

  onGameLeave(): void {
    this.hoveredGame = null;
  }
}