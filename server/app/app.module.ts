import { GeneralGatewayModule } from '@app/gateways/general/general-gateway.module';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { GameMap, gameMapSchema } from '@app/model/database/game-map';
import { Module, Logger } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { GameMapController } from './controllers/game-map/game-map.controller';
import { GameMapValidationService } from './services/game-map/game-map-validation.service';
import { GameMapService } from './services/game-map/game-map.service';

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        GeneralGatewayModule,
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
                imports: [GeneralGatewayModule],
                useFactory: (generalGateway: GeneralGateway) => {
                    const schema = gameMapSchema;

                    schema.post('save', () => {
                        generalGateway.emitGameUpdate();
                    });

                    const queryMethods = ['updateOne', 'findOneAndUpdate', 'deleteOne', 'findOneAndDelete'] as const;

                    queryMethods.forEach((method) => {
                        schema.post(method, () => {
                            generalGateway.emitGameUpdate();
                        });
                    });

                    return schema;
                },
                inject: [GeneralGateway],
            },
        ]),
    ],
    controllers: [GameMapController],
    providers: [GameMapService, GameMapValidationService, GeneralGateway, Logger],
})
export class AppModule {}
