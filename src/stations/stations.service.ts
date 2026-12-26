import {
    Injectable,
    BadRequestException,
    NotFoundException,
} from '@nestjs/common';

import { DataSource } from 'typeorm';

import {
    ChargingStation,
    ChargingPileSpec,
    PowerOption,
    StationPileSummary,
} from './interfaces/charging-station.interface';

@Injectable()
export class StationsService {
    constructor(
        private readonly dataSource: DataSource,
    ) {}

    // ==========================================
    // CHUẨN HÓA TỪ KHÓA TÌM KIẾM
    // ==========================================

    private normalizeSearchKeyword(keyword: string): string {
        return keyword
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[đĐ]/g, 'd')
            .toLowerCase()
            .trim();
    }

    // ==========================================
    // LẤY TOÀN BỘ DANH SÁCH TRẠM SẠC
    // ==========================================

    async findAll() {
        const stations: ChargingStation[] =
            await this.dataSource.query(`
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

    // ==========================================
    // TÌM KIẾM TRẠM SẠC THEO TÊN HOẶC ĐỊA CHỈ
    // HỖ TRỢ TÌM KIẾM CÓ DẤU VÀ KHÔNG DẤU
    // ==========================================

    async search(keyword: string) {
        // Kiểm tra từ khóa
        const searchKeyword = keyword?.trim();

        if (!searchKeyword) {
            return {
                type: 'FeatureCollection',
                features: [],
            };
        }

        if (searchKeyword.length > 100) {
            throw new BadRequestException(
                'Từ khóa tìm kiếm không được vượt quá 100 ký tự.',
            );
        }

        // Chuẩn hóa từ khóa
        const normalizedKeyword =
            this.normalizeSearchKeyword(searchKeyword);

        const searchPattern = `%${normalizedKeyword}%`;

        // Chuỗi ký tự tiếng Việt cần chuyển đổi
        const vietnameseCharacters =
            'àáạảãâầấậẩẫăằắặẳẵ' +
            'èéẹẻẽêềếệểễ' +
            'ìíịỉĩ' +
            'òóọỏõôồốộổỗơờớợởỡ' +
            'ùúụủũưừứựửữ' +
            'ỳýỵỷỹ' +
            'đ';

        // Các ký tự thay thế tương ứng
        const normalizedCharacters =
            'aaaaaaaaaaaaaaaaaa' +
            'eeeeeeeeeee' +
            'iiiii' +
            'ooooooooooooooooo' +
            'uuuuuuuuu' +
            'yyyyy' +
            'd';

        const rows = await this.dataSource.query(
            `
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
                AND (
                    TRANSLATE(
                        LOWER(COALESCE(ten_tram, '')),
                        $2,
                        $3
                    ) LIKE $1

                    OR

                    TRANSLATE(
                        LOWER(COALESCE(dia_chi, '')),
                        $2,
                        $3
                    ) LIKE $1
                )
            ORDER BY
                CASE
                    WHEN TRANSLATE(
                        LOWER(COALESCE(ten_tram, '')),
                        $2,
                        $3
                    ) LIKE $1 THEN 0
                    ELSE 1
                END,
                ten_tram ASC
            LIMIT 100;
            `,
            [
                searchPattern,
                vietnameseCharacters,
                normalizedCharacters,
            ],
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
                },
            })),
        };
    }

    // ==========================================
    // TÌM CÁC TRẠM SẠC GẦN VỊ TRÍ NGƯỜI DÙNG
    // ==========================================

    async findNearby(
        lat: number,
        lon: number,
        radius: number,
    ) {
        // Kiểm tra tọa độ
        if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lon) ||
            lat < -90 ||
            lat > 90 ||
            lon < -180 ||
            lon > 180
        ) {
            throw new BadRequestException(
                'Tọa độ không hợp lệ.',
            );
        }

        // Kiểm tra bán kính
        if (
            !Number.isFinite(radius) ||
            radius <= 0 ||
            radius > 50000
        ) {
            throw new BadRequestException(
                'Bán kính phải lớn hơn 0 và không vượt quá 50000 mét.',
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
            WHERE geom IS NOT NULL
                AND ST_DWithin(
                    geom::geography,
                    ST_SetSRID(
                        ST_MakePoint($1, $2),
                        4326
                    )::geography,
                    $3
                )
            ORDER BY distance_m ASC;
            `,
            [lon, lat, radius],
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

    // ==========================================
    // LẤY DANH SÁCH CÁC MỨC CÔNG SUẤT HIỆN CÓ
    // ==========================================

    async getPowerOptions(): Promise<PowerOption[]> {
        const rows: {
            cong_suat_kw: string | number;
            station_count: string | number;
        }[] = await this.dataSource.query(`
            SELECT
                spec.cong_suat_kw::numeric AS cong_suat_kw,
                COUNT(DISTINCT spec.station_id)::int AS station_count
            FROM charging_pile_specs AS spec
            INNER JOIN charging_stations AS station
                ON station.id = spec.station_id
            WHERE station.geom IS NOT NULL
                AND spec.cong_suat_kw IS NOT NULL
            GROUP BY spec.cong_suat_kw::numeric
            ORDER BY spec.cong_suat_kw::numeric ASC
        `);

        return rows.map((row) => ({
            power_kw: Number(row.cong_suat_kw),
            station_count: Number(row.station_count),
        }));
    }

    // ==========================================
    // LỌC TRẠM SẠC THEO CÔNG SUẤT (kW)
    // ==========================================

    async findByPower(power: number) {
        if (!Number.isFinite(power) || power <= 0) {
            throw new BadRequestException(
                'Công suất phải là số lớn hơn 0.',
            );
        }

        const rows = await this.dataSource.query(
            `
            SELECT
                station.id,
                station.source_key,
                station.ten_tram,
                station.dia_chi,
                station.kinh_do,
                station.vi_do,
                ST_AsGeoJSON(station.geom)::json AS geometry,
                SUM(COALESCE(spec.so_cong_sac, 0))::int AS matched_ports
            FROM charging_stations AS station
            INNER JOIN charging_pile_specs AS spec
                ON spec.station_id = station.id
            WHERE station.geom IS NOT NULL
                AND spec.cong_suat_kw IS NOT NULL
                AND spec.cong_suat_kw::numeric = $1::numeric
            GROUP BY
                station.id,
                station.source_key,
                station.ten_tram,
                station.dia_chi,
                station.kinh_do,
                station.vi_do,
                station.geom
            ORDER BY station.ten_tram ASC, station.id ASC;
            `,
            [power],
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
                    matched_ports: Number(station.matched_ports),
                },
            })),
        };
    }

    // ==========================================
    // LẤY CHI TIẾT TRẠM SẠC KÈM CÔNG SUẤT VÀ SỐ CỔNG
    // ==========================================

    async findById(id: string) {
        const trimmedId = id?.trim();
        const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!trimmedId || !uuidRegex.test(trimmedId)) {
            throw new BadRequestException(
                'Mã trạm sạc không hợp lệ.',
            );
        }

        const stations: ChargingStation[] =
            await this.dataSource.query(
                `
                SELECT
                    id,
                    source_key,
                    ten_tram,
                    dia_chi,
                    kinh_do,
                    vi_do,
                    ST_AsGeoJSON(geom)::json AS geometry
                FROM charging_stations
                WHERE id = $1
                LIMIT 1;
                `,
                [trimmedId],
            );

        if (stations.length === 0) {
            throw new NotFoundException(
                'Không tìm thấy trạm sạc.',
            );
        }

        const station = stations[0];

        const specRows: {
            cong_suat_kw: string | number;
            so_cong_sac: string | number;
        }[] = await this.dataSource.query(
            `
            SELECT
                cong_suat_kw::numeric AS cong_suat_kw,
                SUM(COALESCE(so_cong_sac, 0))::int AS so_cong_sac
            FROM charging_pile_specs
            WHERE station_id = $1
                AND cong_suat_kw IS NOT NULL
            GROUP BY cong_suat_kw::numeric
            ORDER BY cong_suat_kw::numeric ASC;
            `,
            [trimmedId],
        );

        const pileSpecs: ChargingPileSpec[] = specRows.map(
            (row) => ({
                cong_suat_kw: Number(row.cong_suat_kw),
                so_cong_sac: Number(row.so_cong_sac),
            }),
        );

        const totalPorts = pileSpecs.reduce(
            (sum, spec) => sum + spec.so_cong_sac,
            0,
        );

        return {
            type: 'Feature',
            geometry: station.geometry,
            properties: {
                id: station.id,
                source_key: station.source_key,
                ten_tram: station.ten_tram,
                dia_chi: station.dia_chi,
                kinh_do: station.kinh_do,
                vi_do: station.vi_do,
                pile_specs: pileSpecs,
                total_ports: totalPorts,
            },
        };
    }

    // ==========================================
    // LẤY TÓM TẮT CÔNG SUẤT & SỐ CỔNG CHO NHIỀU TRẠM
    // ==========================================

    async getPileSummaries(
        stationIds: unknown,
    ): Promise<Record<string, StationPileSummary>> {
        if (!Array.isArray(stationIds)) {
            throw new BadRequestException(
                'Danh sách mã trạm sạc không hợp lệ.',
            );
        }

        const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        const validIds = [
            ...new Set(
                stationIds
                    .filter((id): id is string => typeof id === 'string')
                    .map((id) => id.trim())
                    .filter((id) => uuidRegex.test(id)),
            ),
        ].slice(0, 2000);

        if (validIds.length === 0) {
            return {};
        }

        const rows: {
            station_id: string;
            max_power_kw: string | number;
            total_ports: string | number;
        }[] = await this.dataSource.query(
            `
            SELECT
                station_id,
                MAX(cong_suat_kw::numeric) AS max_power_kw,
                SUM(COALESCE(so_cong_sac, 0))::int AS total_ports
            FROM charging_pile_specs
            WHERE station_id = ANY($1::uuid[])
                AND cong_suat_kw IS NOT NULL
            GROUP BY station_id;
            `,
            [validIds],
        );

        const summaries: Record<string, StationPileSummary> = {};

        for (const row of rows) {
            summaries[row.station_id] = {
                max_power_kw: Number(row.max_power_kw),
                total_ports: Number(row.total_ports),
            };
        }

        return summaries;
    }

    // ==========================================
    // TÌM CÁC TRẠM SẠC NẰM GẦN TUYẾN ĐƯỜNG
    // ==========================================

    async findAlongRoute(
        geometry: unknown,
        radius: number,
    ) {
        // Kiểm tra hình học tuyến đường
        if (
            !geometry ||
            typeof geometry !== 'object' ||
            !('type' in geometry) ||
            !('coordinates' in geometry)
        ) {
            throw new BadRequestException(
                'Dữ liệu tuyến đường không hợp lệ.',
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
                'Tuyến đường phải có dạng LineString hoặc MultiLineString.',
            );
        }

        // Kiểm tra bán kính
        if (
            !Number.isFinite(radius) ||
            radius <= 0 ||
            radius > 50000
        ) {
            throw new BadRequestException(
                'Bán kính phải lớn hơn 0 và không vượt quá 50000 mét.',
            );
        }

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
            [routeGeoJSON, radius],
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
