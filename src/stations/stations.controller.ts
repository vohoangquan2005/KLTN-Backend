
import { Controller, Get, Post, Query, Body } from '@nestjs/common';
import { StationsService } from './stations.service';

@Controller('stations')
export class StationsController {
    constructor(
        private readonly stationsService: StationsService,
    ) {}

    @Get()
    async findAll() {
        return this.stationsService.findAll();
    }

    // Tìm các trạm sạc gần vị trí được cung cấp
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

    // Tìm các trạm sạc nằm gần tuyến đường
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
