import { NoContentInterceptor } from '@app/interceptors/no-content.interceptor';
import { CreateGameDto } from '@app/model/dto/game/create-game.dto';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { UpdateGameDto } from '@app/model/dto/game/update-game.dto';
import { AddVirtualPlayerDto } from '@app/model/dto/player/add-virtual-player.dto';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { TurnLifecycleService } from '@app/services/turn/turn-life-cycle/turn-life-cycle.service';
import { SOCKET_ID_HEADER } from '@common/common.constants';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { Player } from '@common/interface/player.interface';
import { CacheInterceptor } from '@nestjs/cache-manager';
import { Body, Controller, Delete, Get, Headers, HttpCode, HttpStatus, Param, Post, Put, UseInterceptors } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiForbiddenResponse,
    ApiInternalServerErrorResponse,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiTags,
} from '@nestjs/swagger';

@ApiTags('Game')
@Controller('game')
export class GameController {
    constructor(
        private readonly gameStore: GameStoreService,
        private readonly turnLifecycleService: TurnLifecycleService,
    ) {}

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
    async createGame(@Body() newGame: CreateGameDto): Promise<CreateGameResponse> {
        return this.gameStore.createGame(newGame.playerInfo, newGame.gameMapId);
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
        return this.gameStore.getAllGames();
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
        return this.gameStore.getGameInfo(id);
    }

    @ApiOkResponse({
        description: 'Get the preview image of a game by its ID',
        type: String,
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if the specified game does not exist or does not have a preview image',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.OK)
    @UseInterceptors(CacheInterceptor)
    @Get('/:id/preview-image')
    async getGamePreviewImage(@Param('id') id: string): Promise<string> {
        return this.gameStore.getGamePreviewImage(id);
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
    async deleteGame(@Param('id') id: string): Promise<void> {
        this.turnLifecycleService.cleanup(id);
        return this.gameStore.deleteGame(id);
    }

    @ApiOkResponse({
        description: 'Update a game by its ID',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if the request body is invalid',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if the specified game does not exist',
    })
    @ApiConflictResponse({
        description: 'Return CONFLICT http status if the update violates a game rule',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.OK)
    @Put('/:id')
    async updateGame(@Param('id') id: string, @Body() game: UpdateGameDto): Promise<void> {
        return this.gameStore.updateGame({ ...game, id });
    }

    @ApiCreatedResponse({
        description: 'Add a player to a game',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if the request body is invalid',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if the specified game does not exist',
    })
    @ApiConflictResponse({
        description: 'Return CONFLICT http status if the game is already started or full',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.CREATED)
    @Post('/:id/player')
    async addPlayerToGame(@Param('id') id: string, @Body() playerInfo: NewPlayerInfoDto): Promise<Player> {
        return this.gameStore.addPlayerToGame(playerInfo, id);
    }

    @ApiCreatedResponse({
        description: 'Add a virtual player to a game',
    })
    @ApiBadRequestResponse({
        description: 'Return BAD_REQUEST http status if the request body is invalid',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if the specified game does not exist',
    })
    @ApiConflictResponse({
        description: 'Return CONFLICT http status if the game is already started or full',
    })
    @ApiForbiddenResponse({
        description: 'Return FORBIDDEN http status if requester is not the host',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.CREATED)
    @Post('/:id/virtual-player')
    async addVirtualPlayerToGame(
        @Param('id') id: string,
        @Body() virtualPlayerInfo: AddVirtualPlayerDto,
        @Headers(SOCKET_ID_HEADER) requesterSocketId: string,
    ): Promise<Player> {
        return this.gameStore.addVirtualPlayerToGame(id, virtualPlayerInfo.virtualPlayerType, requesterSocketId);
    }

    @ApiNoContentResponse({
        description: 'Remove a player from a game',
    })
    @ApiNotFoundResponse({
        description: 'Return NOT_FOUND http status if the specified game or player does not exist',
    })
    @ApiForbiddenResponse({
        description: 'Return FORBIDDEN http status if requester is neither the target player nor the host',
    })
    @ApiInternalServerErrorResponse({
        description: 'Return INTERNAL_SERVER_ERROR http status if an unexpected error occurred',
    })
    @HttpCode(HttpStatus.NO_CONTENT)
    @Delete('/:id/player/:playerId')
    async removePlayerFromGame(
        @Param('id') id: string,
        @Param('playerId') playerId: string,
        @Headers(SOCKET_ID_HEADER) requesterSocketId: string,
    ): Promise<void> {
        return this.gameStore.removePlayerFromGame(id, playerId, requesterSocketId);
    }
}
