export interface ChargingStation {
    id: number;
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