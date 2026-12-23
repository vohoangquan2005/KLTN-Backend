
import {
    Controller,
    Get,
    Post,
    Query,
    Body,
} from '@nestjs/common';

import { StationsService } from './stations.service';

@Controller('stations')
export class StationsController {
    constructor(
        private readonly stationsService: StationsService,
    ) {}

    // LẤY TOÀN BỘ DANH SÁCH TRẠM SẠC
    @Get()
    async findAll() {
        return this.stationsService.findAll();
    }

    // TÌM KIẾM TRẠM SẠC THEO TÊN HOẶC ĐỊA CHỈ
    @Get('search')
    async search(
        @Query('keyword') keyword: string,
    ) {
        return this.stationsService.search(keyword);
    }

    // TÌM CÁC TRẠM SẠC GẦN VỊ TRÍ NGƯỜI DÙNG
    @Get('nearby')
    findNearby(
        @Query('lat') lat: string,
        @Query('lon') lon: string,
        @Query('radius') radius?: string,
    ) {
        return this.stationsService.findNearby(
            Number(lat),
            Number(lon),
            radius === undefined ? 5000 : Number(radius),
        );
    }

    // TÌM CÁC TRẠM SẠC NẰM GẦN TUYẾN ĐƯỜNG
    @Post('along-route')
    findAlongRoute(
        @Body('geometry') geometry: unknown,
        @Body('radius') radius?: number,
    ) {
        return this.stationsService.findAlongRoute(
            geometry,
            radius === undefined ? 5000 : Number(radius),
        );
    }
}
