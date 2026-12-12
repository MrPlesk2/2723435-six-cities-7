import { useEffect, useRef, useState, MutableRefObject } from 'react';
import { Map, TileLayer } from 'leaflet';

import type { City } from '../types/types';
import { ZOOM } from '../const';

const MapSettings = {
  TILE_LAYER: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
  ATTRIBUTION: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
};

const useMap = (
  mapRef: MutableRefObject<HTMLElement | null>,
  city: City
): Map | null => {
  const [map, setMap] = useState<Map | null>(null);
  const initialCenter = useRef(city.location);

  useEffect(() => {
    if (mapRef.current !== null) {
      const instance = new Map(mapRef.current, {
        center: {
          lat: initialCenter.current.latitude,
          lng: initialCenter.current.longitude,
        },
        zoom: ZOOM,
      });

      const layer = new TileLayer(
        MapSettings.TILE_LAYER,
        {
          attribution: MapSettings.ATTRIBUTION,
        }
      );

      instance.addLayer(layer);

      setMap(instance);
      return () => { instance.remove(); };
    }
  }, [mapRef]);

  return map;
};

export default useMap;
