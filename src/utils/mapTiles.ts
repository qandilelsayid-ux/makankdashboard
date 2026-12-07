// One map tile source for every Leaflet map in the dashboard.
// CartoDB basemaps now answer every tile with "API KEY REQUIRED", and the
// OpenStreetMap tile servers are blocked for many users in Egypt, so the maps
// use Esri's World Street Map: no key, Arabic street names. Dark mode keeps
// the same street map (Esri's dark canvas has no street names).
export const MAP_TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}";

export const MAP_TILE_ATTRIBUTION = "Tiles &copy; Esri";

export const mapTileUrl = (_isDark?: boolean) => MAP_TILE_URL;
