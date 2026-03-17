import { GeneralGatewayModule } from '@app/gateways/general/general-gateway.module';
import { Module } from '@nestjs/common';
import { SocketEmitService } from './socket-emit.service';

@Module({
    imports: [GeneralGatewayModule],
    providers: [SocketEmitService],
    exports: [SocketEmitService],
})
export class SocketEmitModule {}
