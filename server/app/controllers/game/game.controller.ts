import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Query, UseInterceptors } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiCreatedResponse,
    ApiInternalServerErrorResponse,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiTags,
} from '@nestjs/swagger';
import { NoContentInterceptor } from '@app/interceptors/no-content.interceptor';
import { GameStoreService } from '@app/services/game/game-store.service';
import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';

@ApiTags('Game')
@Controller('game')
export class GameController {
    constructor(private readonly gameStore: GameStoreService) {}

    @ApiCreatedResponse({
        description: 'Create a new game and return its ID',
        type: String,
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if the request body is invalid',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.CREATED)
    @Post('/')
    async createGame(@Body() playerInfo: PlayerInfoDto, @Query('gameMapId') gameMapId: string): Promise<string> {
        return await this.gameStore.createGame(playerInfo, gameMapId);
    }

    @ApiOkResponse({
        description: 'Get all games',
        type: GameInfoDto,
        isArray: true,
    })
    @ApiNoContentResponse({
        description: 'Return NO_CONTENT http status if no games are found',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @UseInterceptors(NoContentInterceptor)
    @HttpCode(HttpStatus.OK)
    @Get('/')
    async getAllGames(): Promise<GameInfoDto[]> {
        return await this.gameStore.getAllGames();
    }

    @ApiOkResponse({
        description: 'Get a game by its ID',
        type: GameInfoDto,
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if the specified game does not exist',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.OK)
    @Get('/:id')
    async getGameById(@Param('id') id: string): Promise<GameInfoDto> {
        return await this.gameStore.getGameInfo(id);
    }

    @ApiOkResponse({
        description: 'Delete a game by its ID',
        type: Boolean,
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if the specified game does not exist',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.NO_CONTENT)
    @Delete('/:id')
    async deleteGame(@Param('id') id: string): Promise<boolean> {
        return await this.gameStore.deleteGame(id);
    }
}
