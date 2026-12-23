import { Injectable, BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { ChargingStation } from './interfaces/charging-station.interface';

@Injectable()
export class StationsService {
    constructor(
        private readonly dataSource: DataSource,
    ) { }

    // LẤY TOÀN BỘ DANH SÁCH TRẠM SẠC
    async findAll() {
        const stations: ChargingStation[] = await this.dataSource.query
            (`
            SELECT
                id,
                source_key,
                ten_tram,
                dia_chi,
                kinh_do,
                vi_do,
                ST_AsGeoJSON(geom)::json AS geometry
            FROM charging_stations
            WHERE geom IS NOT NULL
            ORDER BY id ASC
        `);

        // Chuyển dữ liệu sang định dạng GeoJSON
        return {
            type: 'FeatureCollection',
            features: stations.map((station) => ({
                type: 'Feature',
                geometry: station.geometry,
                properties: {
                    id: station.id,
                    source_key: station.source_key,
                    ten_tram: station.ten_tram,
                    dia_chi: station.dia_chi,
                    kinh_do: station.kinh_do,
                    vi_do: station.vi_do,
                },
            })),
        };
    }

    // TÌM CÁC TRẠM SẠC GẦN VỊ TRÍ NGƯỜI DÙNG
    async findNearby(lat: number, lon: number, radius: number) {
        // Kiểm tra tọa độ
        if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lon) ||
            lat < -90 ||
            lat > 90 ||
            lon < -180 ||
            lon > 180
        ) {
            throw new BadRequestException("Tọa độ không hợp lệ.");
        }

        // Kiểm tra bán kính
        if (
            !Number.isFinite(radius) ||
            radius <= 0 ||
            radius > 50000
        ) {
            throw new BadRequestException(
                "Bán kính phải lớn hơn 0 và không vượt quá 50000 mét."
            );
        }

        const rows = await this.dataSource.query(
            `
        SELECT
            id,
            source_key,
            ten_tram,
            dia_chi,
            kinh_do,
            vi_do,
            ST_AsGeoJSON(geom)::json AS geometry,
            ST_Distance(
                geom::geography,
                ST_SetSRID(
                    ST_MakePoint($1, $2),
                    4326
                )::geography
            ) AS distance_m
        FROM charging_stations
        WHERE ST_DWithin(
            geom::geography,
            ST_SetSRID(
                ST_MakePoint($1, $2),
                4326
            )::geography,
            $3
        )
        ORDER BY distance_m ASC;
        `,
            [lon, lat, radius]
        );

        return {
            type: "FeatureCollection",
            features: rows.map((station: any) => ({
                type: "Feature",
                geometry: station.geometry,
                properties: {
                    id: station.id,
                    source_key: station.source_key,
                    ten_tram: station.ten_tram,
                    dia_chi: station.dia_chi,
                    kinh_do: station.kinh_do,
                    vi_do: station.vi_do,
                    distance_m: Number(station.distance_m),
                },
            })),
        };
    }


    // TÌM CÁC TRẠM SẠC NẰM GẦN TUYẾN ĐƯỜNG
    async findAlongRoute(geometry: unknown, radius: number) {
        // Kiểm tra hình học tuyến đường
        if (
            !geometry ||
            typeof geometry !== 'object' ||
            !('type' in geometry) ||
            !('coordinates' in geometry)
        ) {
            throw new BadRequestException(
                'Dữ liệu tuyến đường không hợp lệ.'
            );
        }

        const route = geometry as {
            type: string;
            coordinates: unknown;
        };

        if (
            !['LineString', 'MultiLineString'].includes(route.type) ||
            !Array.isArray(route.coordinates) ||
            route.coordinates.length === 0
        ) {
            throw new BadRequestException(
                'Tuyến đường phải có dạng LineString hoặc MultiLineString.'
            );
        }

        // Kiểm tra bán kính
        if (
            !Number.isFinite(radius) ||
            radius <= 0 ||
            radius > 50000
        ) {
            throw new BadRequestException(
                'Bán kính phải lớn hơn 0 và không vượt quá 50000 mét.'
            );
        }

        // Chuyển hình học tuyến đường thành chuỗi GeoJSON
        const routeGeoJSON = JSON.stringify(route);

        const rows = await this.dataSource.query(
            `
            WITH route AS (
                SELECT
                    ST_SetSRID(
                        ST_GeomFromGeoJSON($1),
                        4326
                    )::geography AS route_geog
            )
            SELECT
                station.id,
                station.source_key,
                station.ten_tram,
                station.dia_chi,
                station.kinh_do,
                station.vi_do,
                ST_AsGeoJSON(station.geom)::json AS geometry,
                ST_Distance(
                    station.geom::geography,
                    route.route_geog
                ) AS distance_m
            FROM charging_stations AS station
            CROSS JOIN route
            WHERE station.geom IS NOT NULL
                AND ST_DWithin(
                    station.geom::geography,
                    route.route_geog,
                    $2
                )
            ORDER BY distance_m ASC;
            `,
            [routeGeoJSON, radius]
        );

        return {
            type: 'FeatureCollection',
            features: rows.map((station: any) => ({
                type: 'Feature',
                geometry: station.geometry,
                properties: {
                    id: station.id,
                    source_key: station.source_key,
                    ten_tram: station.ten_tram,
                    dia_chi: station.dia_chi,
                    kinh_do: station.kinh_do,
                    vi_do: station.vi_do,
                    distance_m: Number(station.distance_m),
                },
            })),
        };
    }

}
