# Warnova

## Current State
- MonitorTab uses Leaflet + OpenStreetMap for the interactive map
- reverseGeocode() uses Nominatim (OpenStreetMap) API

## Requested Changes (Diff)

### Add
- @react-google-maps/api package
- Google Maps Geocoding API in reverseGeocode()

### Modify
- MonitorTab: replace Leaflet MapContainer with Google Maps GoogleMap component
- reverseGeocode: switch to Google Maps Geocoding API

### Remove
- Leaflet/react-leaflet imports and CSS

## Implementation Plan
1. Add @react-google-maps/api to package.json dependencies
2. Update reverseGeocode() in anomalyDetection.ts to use Google Maps Geocoding API
3. Rewrite map in MonitorTab using GoogleMap + Marker from @react-google-maps/api
4. API key via VITE_GOOGLE_MAPS_API_KEY with placeholder
