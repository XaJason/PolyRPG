import { APP_CACHE_TTL_SECONDS } from '@app/constants/app.constants';
import { GameMapController } from '@app/controllers/game-map/game-map.controller';
import { GameMap, gameMapSchema } from '@app/game-map/game-map.schema';
import { GeneralGatewayModule } from '@app/gateways/general/general-gateway.module';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { GameJoinService } from '@app/services/game/join/game-join.service';
import { CacheModule } from '@nestjs/cache-manager';
import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { MongooseModule } from '@nestjs/mongoose';
import { GameController } from './controllers/game/game.controller';
import { SocketEmitModule } from './modules/socket-emit/socket-emit.module';
import { AvatarSelectionService } from './services/avatar-selection/avatar-selection.service';
import { ChatMessageService } from './services/chat-message/chat-message.service';
import { GameMapPreviewStartupService } from './services/game-map/game-map-preview-startup.service';
import { GameMapPreviewStorageService } from './services/game-map/game-map-preview-storage.service';
import { GameMapPreviewService } from './services/game-map/game-map-preview.service';
import { GameMapValidationService } from './services/game-map/validation/game-map-validation.service';
import { GameCombatOutcomeService } from './services/game/combat/game-combat-outcome.service';
import { GameCombatService } from './services/game/combat/game-combat.service';
import { GameCtfWinService } from './services/game/ctf/game-ctf-win.service';
import { GameCtfService } from './services/game/ctf/game-ctf.service';
import { GameLogicService } from './services/game/logic/game-logic.service';
import { GameMovementService } from './services/game/movement/game-movement.service';
import { GameSanctuaryService } from './services/game/sanctuary/game-sanctuary.service';
import { GameStoreCleanerService } from './services/game/store/cleaner/game-store-cleaner.service';
import { GameStoreService } from './services/game/store/game-store.service';
import { VirtualPlayerActionService } from './services/game/virtual-player/virtual-player-action.service';
import { VirtualPlayerTurnService } from './services/game/virtual-player/virtual-player-turn.service';
import { WinnerService } from './services/game/winner/winner.service';
import { PlayerService } from './services/player/player.service';
import { SocketEmitService } from './services/socket-emit/socket-emit.service';
import { TurnLifecycleService } from './services/turn/turn-life-cycle/turn-life-cycle.service';
import { TurnTimeFactoryService } from './services/turn/turn-time/turn-time.factory.service';
import { TurnTimeService } from './services/turn/turn-time/turn-time.service';
import { setupSchemaHooks } from './utils/schema-hooks.utils';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        EventEmitterModule.forRoot(),
        CacheModule.register({
            ttl: APP_CACHE_TTL_SECONDS,
        }),
        GeneralGatewayModule,
        SocketEmitModule,
        MongooseModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: async (config: ConfigService) => ({
                uri: config.get<string>('DATABASE_CONNECTION_STRING'), // Loaded from .env
            }),
        }),
        MongooseModule.forFeatureAsync([
            {
                name: GameMap.name,
                imports: [SocketEmitModule],
                useFactory: (socketEmit: SocketEmitService) => setupSchemaHooks(gameMapSchema, socketEmit),
                inject: [SocketEmitService],
            },
        ]),
    ],
    controllers: [GameMapController, GameController],
    providers: [
        GameMapService,
        GameMapPreviewService,
        GameMapPreviewStartupService,
        GameMapPreviewStorageService,
        GameMapValidationService,
        GameStoreService,
        GameStoreCleanerService,
        VirtualPlayerActionService,
        VirtualPlayerTurnService,
        GameLogicService,
        GameMovementService,
        GameSanctuaryService,
        GameCombatOutcomeService,
        GameCombatService,
        GameCtfWinService,
        GameCtfService,
        GameJoinService,
        PlayerService,
        WinnerService,
        AvatarSelectionService,
        ChatMessageService,
        TurnLifecycleService,
        TurnTimeFactoryService,
        TurnTimeService,
        Logger,
    ],
})
export class AppModule {}
