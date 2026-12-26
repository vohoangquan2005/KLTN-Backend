export interface ChargingStation {
    id: string;
    source_key: string;
    ten_tram: string;
    dia_chi: string;
    kinh_do: number;
    vi_do: number;

    geometry: {
        type: 'Point';
        coordinates: [number, number];
    };
}

export interface ChargingPileSpec {
    cong_suat_kw: number;
    so_cong_sac: number;
}

export interface PowerOption {
    power_kw: number;
    station_count: number;
}

export interface StationPileSummary {
    max_power_kw: number;
    total_ports: number;
}