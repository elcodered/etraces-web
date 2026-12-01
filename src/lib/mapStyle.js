export const satelliteTiles = import.meta.env.VITE_GIS_SATELLITE_TILES
export const satelliteAttribution = import.meta.env.VITE_GIS_SATELLITE_ATTRIBUTION

export function basemapStyle() {
  return {
    version: 8,
    sources: {
      street: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors' },
      ...(satelliteTiles && satelliteAttribution ? { satellite: { type: 'raster', tiles: [satelliteTiles], tileSize: 256, attribution: satelliteAttribution } } : {}),
    },
    layers: [{ id: 'street', type: 'raster', source: 'street' }, ...(satelliteTiles && satelliteAttribution ? [{ id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } }] : [])],
  }
}
