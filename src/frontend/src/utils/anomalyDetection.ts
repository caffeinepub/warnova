export interface WeatherData {
  temperature: number; // Celsius
  humidity: number; // %
  rainfall: number; // mm/h
  windSpeed: number; // km/h
}

export interface DetectionResult {
  isAnomaly: boolean;
  disasterType: string | null;
  confidence: number;
  shapValues: {
    temperature: number;
    humidity: number;
    rainfall: number;
    windSpeed: number;
  };
  timeRemainingHours: number;
  evacuationRoute: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function shapContribution(
  value: number,
  normalMin: number,
  normalMax: number,
  extremeMax: number,
): number {
  if (value <= normalMax && value >= normalMin) return 0;
  const distance = value > normalMax ? value - normalMax : normalMin - value;
  const range = extremeMax - normalMax || 1;
  return clamp(distance / range, -1, 1);
}

export function detectAnomaly(weather: WeatherData): DetectionResult {
  const { temperature, humidity, rainfall, windSpeed } = weather;

  const isFlood = rainfall > 50 && humidity > 85;
  const isStorm = windSpeed > 80 && rainfall > 30;
  const isHeatwave = temperature > 40 && humidity < 20;
  const isAnomaly = isFlood || isStorm || isHeatwave;

  let disasterType: string | null = null;
  let timeRemainingHours = 0;

  if (isFlood) {
    disasterType = "flood";
    timeRemainingHours = Math.max(1.0, 24 - rainfall / 5);
  } else if (isStorm) {
    disasterType = "storm";
    timeRemainingHours = Math.max(0.5, 12 - windSpeed / 20);
  } else if (isHeatwave) {
    disasterType = "heatwave";
    timeRemainingHours = Math.max(2.0, 48 - temperature);
  }

  const shapTemp = shapContribution(temperature, 15, 35, 50);
  const shapHumidity = shapContribution(humidity, 40, 75, 100);
  const shapRainfall = shapContribution(rainfall, 0, 20, 80);
  const shapWind = shapContribution(windSpeed, 0, 40, 120);

  let confidence = 0;
  if (isAnomaly) {
    const extremeness =
      Math.abs(shapTemp) * 0.25 +
      Math.abs(shapHumidity) * 0.25 +
      Math.abs(shapRainfall) * 0.25 +
      Math.abs(shapWind) * 0.25;
    confidence = Math.round(clamp(65 + extremeness * 35, 65, 99));
  } else {
    const totalExtreme =
      Math.abs(shapTemp) +
      Math.abs(shapHumidity) +
      Math.abs(shapRainfall) +
      Math.abs(shapWind);
    confidence = Math.round(clamp(60 + totalExtreme * 10, 60, 90));
  }

  const safeLat = 40.7589;
  const safeLon = -73.9851;
  const evacuationRoute = `https://www.google.com/maps/dir/40.7128,-74.0060/${safeLat},${safeLon}/@40.7128,-74.0060,12z/data=!3m1!4b1!4m2!4m1!3e0`;

  return {
    isAnomaly,
    disasterType,
    confidence,
    shapValues: {
      temperature: Number.parseFloat(shapTemp.toFixed(3)),
      humidity: Number.parseFloat(shapHumidity.toFixed(3)),
      rainfall: Number.parseFloat(shapRainfall.toFixed(3)),
      windSpeed: Number.parseFloat(shapWind.toFixed(3)),
    },
    timeRemainingHours: Number.parseFloat(timeRemainingHours.toFixed(1)),
    evacuationRoute,
  };
}

export function generateMockWeather(dangerous = false): WeatherData {
  if (!dangerous) {
    return {
      temperature: 15 + Math.random() * 18,
      humidity: 40 + Math.random() * 35,
      rainfall: Math.random() * 15,
      windSpeed: Math.random() * 35,
    };
  }

  const scenario = Math.floor(Math.random() * 3);
  if (scenario === 0) {
    return {
      temperature: 25 + Math.random() * 5,
      humidity: 88 + Math.random() * 10,
      rainfall: 55 + Math.random() * 30,
      windSpeed: 20 + Math.random() * 20,
    };
  }
  if (scenario === 1) {
    return {
      temperature: 18 + Math.random() * 10,
      humidity: 70 + Math.random() * 20,
      rainfall: 35 + Math.random() * 30,
      windSpeed: 85 + Math.random() * 40,
    };
  }
  return {
    temperature: 42 + Math.random() * 8,
    humidity: 10 + Math.random() * 8,
    rainfall: Math.random() * 3,
    windSpeed: 15 + Math.random() * 15,
  };
}

export async function fetchRealWeather(
  lat: number,
  lon: number,
): Promise<WeatherData> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&wind_speed_unit=kmh`;
  const res = await fetch(url);
  const json = await res.json();
  const c = json.current;
  return {
    temperature: c.temperature_2m ?? 20,
    humidity: c.relative_humidity_2m ?? 50,
    rainfall: c.precipitation ?? 0,
    windSpeed: c.wind_speed_10m ?? 10,
  };
}

export async function reverseGeocode(
  lat: number,
  lon: number,
): Promise<string> {
  try {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (apiKey && apiKey !== "YOUR_GOOGLE_MAPS_API_KEY_HERE") {
      // Use Google Maps Geocoding API
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${apiKey}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.results && json.results.length > 0) {
        const result = json.results[0];
        // Try to extract city and country from address_components
        const components: Array<{
          long_name: string;
          short_name: string;
          types: string[];
        }> = result.address_components || [];
        const city = components.find(
          (c) =>
            c.types.includes("locality") ||
            c.types.includes("administrative_area_level_2"),
        )?.long_name;
        const country = components.find((c) =>
          c.types.includes("country"),
        )?.long_name;
        return (
          [city, country].filter(Boolean).join(", ") ||
          result.formatted_address ||
          `${lat.toFixed(4)}, ${lon.toFixed(4)}`
        );
      }
    }
    // Fallback to Nominatim if no API key configured
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
    const res = await fetch(url, { headers: { "Accept-Language": "en" } });
    const json = await res.json();
    const addr = json.address;
    return (
      [addr?.city || addr?.town || addr?.village || addr?.county, addr?.country]
        .filter(Boolean)
        .join(", ") || `${lat.toFixed(4)}, ${lon.toFixed(4)}`
    );
  } catch {
    return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  }
}
