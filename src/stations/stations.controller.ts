
import {
    Controller,
    Get,
    Post,
    Query,
    Body,
    Param,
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

    // LẤY DANH SÁCH CÁC MỨC CÔNG SUẤT HIỆN CÓ
    @Get('power-options')
    async getPowerOptions() {
        return this.stationsService.getPowerOptions();
    }

    // LỌC TRẠM SẠC THEO CÔNG SUẤT (kW)
    @Get('by-power')
    async findByPower(
        @Query('power') power: string,
    ) {
        return this.stationsService.findByPower(
            power === undefined || power.trim() === ''
                ? Number.NaN
                : Number(power),
        );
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

    // LẤY TÓM TẮT CÔNG SUẤT VÀ SỐ CỔNG CHO NHIỀU TRẠM SẠC
    @Post('pile-summaries')
    getPileSummaries(
        @Body('stationIds') stationIds: unknown,
    ) {
        return this.stationsService.getPileSummaries(stationIds);
    }

    // LẤY CHI TIẾT TRẠM SẠC KÈM CÔNG SUẤT VÀ SỐ CỔNG
    @Get(':id')
    async findById(
        @Param('id') id: string,
    ) {
        return this.stationsService.findById(id);
    }
}
