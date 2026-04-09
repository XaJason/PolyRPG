import { GeneralGatewayModule } from '@app/gateways/general/general-gateway.module';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { Module } from '@nestjs/common';

@Module({
    imports: [GeneralGatewayModule],
    providers: [SocketEmitService],
    exports: [SocketEmitService],
})
export class SocketEmitModule {}
