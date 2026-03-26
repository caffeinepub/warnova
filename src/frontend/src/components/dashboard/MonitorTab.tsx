import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import {
  Loader2,
  MapPin,
  MessageSquare,
  PlayCircle,
  RefreshCw,
  Zap,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { useTriggerAlert } from "../../hooks/useQueries";
import {
  type DetectionResult,
  type WeatherData,
  detectAnomaly,
  fetchRealWeather,
  generateMockWeather,
  reverseGeocode,
} from "../../utils/anomalyDetection";

interface Props {
  adminMode: boolean;
}

const EMPTY_WEATHER: WeatherData = {
  temperature: 0,
  humidity: 0,
  rainfall: 0,
  windSpeed: 0,
};

const MAP_CONTAINER_STYLE = { height: "300px", width: "100%" };

export default function MonitorTab({ adminMode }: Props) {
  const [weather, setWeather] = useState<WeatherData>(EMPTY_WEATHER);
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [autoScan, setAutoScan] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lon: number;
  } | null>(null);
  const [locationName, setLocationName] = useState("");
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const triggerAlert = useTriggerAlert();

  const { isLoaded: isMapLoaded } = useJsApiLoader({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? "",
  });

  const runDetection = useCallback(
    (data: WeatherData, locName?: string) => {
      setScanning(true);
      setTimeout(() => {
        const res = detectAnomaly(data);
        setResult(res);
        setScanning(false);
        if (res.isAnomaly) {
          toast.warning(
            `⚠️ ${res.disasterType?.toUpperCase()} DETECTED — ${res.timeRemainingHours}h remaining`,
          );
          navigator.vibrate?.([500, 200, 500, 200, 500]);
          if ("Notification" in window) {
            Notification.requestPermission().then((permission) => {
              if (permission === "granted") {
                new Notification("⚠️ Warnova Disaster Alert", {
                  body: `${res.disasterType?.toUpperCase()} detected near ${
                    locName || locationName || "your location"
                  }. ~${res.timeRemainingHours}h remaining. Take action now!`,
                  icon: "/assets/uploads/image-019d2c26-b3dc-709e-917b-d76c657b3033-1.png",
                });
              }
            });
          }
        }
      }, 600);
    },
    [locationName],
  );

  const fetchLocationAndWeather = useCallback(
    async (silent = false) => {
      if (!silent) setFetchingLocation(true);
      setLocationError(null);

      return new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const lat = pos.coords.latitude;
            const lon = pos.coords.longitude;
            try {
              const [realWeather, name] = await Promise.all([
                fetchRealWeather(lat, lon),
                reverseGeocode(lat, lon),
              ]);
              setWeather(realWeather);
              setUserLocation({ lat, lon });
              setLocationName(name);
              if (!silent) setFetchingLocation(false);
              runDetection(realWeather, name);
            } catch {
              setLocationError("Failed to fetch weather data.");
              setUserLocation({ lat, lon });
              if (!silent) setFetchingLocation(false);
            }
            resolve();
          },
          () => {
            setLocationError(
              "GPS access denied. Allow location access to use real weather data.",
            );
            if (!silent) setFetchingLocation(false);
            resolve();
          },
          { enableHighAccuracy: true, timeout: 10000 },
        );
      });
    },
    [runDetection],
  );

  // Store latest fetchLocationAndWeather in a ref so mount effect is stable
  const fetchLocationAndWeatherRef = useRef(fetchLocationAndWeather);
  fetchLocationAndWeatherRef.current = fetchLocationAndWeather;

  // Auto-fetch on mount
  useEffect(() => {
    fetchLocationAndWeatherRef
      .current(false)
      .finally(() => setInitializing(false));
  }, []);

  const handleDetectLocation = () => {
    fetchLocationAndWeather(false);
  };

  const handleRunDetection = () => runDetection(weather);

  const handleDangerScenario = () => {
    const dangerous = generateMockWeather(true);
    setWeather(dangerous);
    runDetection(dangerous);
  };

  const handleMapClick = useCallback(
    async (e: google.maps.MapMouseEvent) => {
      if (!e.latLng) return;
      const lat = e.latLng.lat();
      const lon = e.latLng.lng();
      setFetchingLocation(true);
      setLocationError(null);
      try {
        const [realWeather, name] = await Promise.all([
          fetchRealWeather(lat, lon),
          reverseGeocode(lat, lon),
        ]);
        setWeather(realWeather);
        setUserLocation({ lat, lon });
        setLocationName(name);
        runDetection(realWeather, name);
      } catch {
        setLocationError("Failed to fetch weather for selected location.");
        setUserLocation({ lat, lon });
      } finally {
        setFetchingLocation(false);
      }
    },
    [runDetection],
  );

  // Auto-scan: re-fetch real weather if location is available, otherwise skip
  useEffect(() => {
    if (autoScan) {
      intervalRef.current = setInterval(async () => {
        if (userLocation) {
          try {
            const realWeather = await fetchRealWeather(
              userLocation.lat,
              userLocation.lon,
            );
            setWeather(realWeather);
            runDetection(realWeather, locationName);
          } catch {
            // silently skip on error
          }
        } else {
          // No location available yet — try to get it
          fetchLocationAndWeather(true);
        }
      }, 30000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [
    autoScan,
    userLocation,
    locationName,
    runDetection,
    fetchLocationAndWeather,
  ]);

  const handleTriggerBackendAlert = async () => {
    if (!result?.isAnomaly || !result.disasterType) return;
    try {
      await triggerAlert.mutateAsync({
        disasterType: result.disasterType,
        epicenterLat: userLocation?.lat ?? 40.7128,
        epicenterLon: userLocation?.lon ?? -74.006,
        timeRemainingHours: result.timeRemainingHours,
        shapTemp: result.shapValues.temperature,
        shapHumidity: result.shapValues.humidity,
        shapRainfall: result.shapValues.rainfall,
        shapWindSpeed: result.shapValues.windSpeed,
        evacuationRoute: result.evacuationRoute,
      });
      toast.success("Alert triggered and stored on-chain!");
    } catch {
      toast.error("Failed to trigger alert");
    }
  };

  const buildSmsMessage = () => {
    if (!result) return "";
    const loc =
      locationName ||
      (userLocation
        ? `${userLocation.lat.toFixed(4)}, ${userLocation.lon.toFixed(4)}`
        : "Unknown");
    return [
      "🚨 WARNOVA DISASTER ALERT 🚨",
      "",
      `Disaster: ${result.disasterType?.toUpperCase() ?? "UNKNOWN"}`,
      `Location: ${loc}`,
      `Confidence: ${result.confidence}%`,
      `Time Window: ~${result.timeRemainingHours}h`,
      `Weather: Temp ${weather.temperature.toFixed(1)}°C, Humidity ${weather.humidity.toFixed(0)}%, Rain ${weather.rainfall.toFixed(1)}mm/h, Wind ${weather.windSpeed.toFixed(1)}km/h`,
      "",
      `⚠️ Evacuate immediately! Route: ${result.evacuationRoute}`,
      "",
      "Sent via Warnova Alert System",
    ].join("\n");
  };

  const handleSendSms = () => {
    const msg = buildSmsMessage();
    window.location.href = `sms:?body=${encodeURIComponent(msg)}`;
  };

  const shapData = result
    ? [
        { name: "Temperature", value: result.shapValues.temperature },
        { name: "Humidity", value: result.shapValues.humidity },
        { name: "Rainfall", value: result.shapValues.rainfall },
        { name: "Wind Speed", value: result.shapValues.windSpeed },
      ]
    : [];

  const isLoading = initializing || fetchingLocation;

  const mapCenter = userLocation
    ? { lat: userLocation.lat, lng: userLocation.lon }
    : { lat: 20, lng: 0 };

  return (
    <div className="space-y-6" data-ocid="monitor.section">
      <div>
        <h2 className="font-display font-bold text-2xl">Anomaly Monitor</h2>
        <p className="text-muted-foreground text-sm mt-0.5">
          Real-time AI detection using live weather data
        </p>
      </div>

      {/* Auto-fetch status / Detect My Location CTA */}
      <div className="space-y-2">
        <Button
          size="lg"
          onClick={handleDetectLocation}
          disabled={isLoading}
          className="w-full bg-amber-500 hover:bg-amber-400 text-black font-bold text-base py-6 rounded-xl shadow-lg shadow-amber-500/20 transition-all"
          data-ocid="monitor.detect_location.primary_button"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              {initializing
                ? "Getting Your Location..."
                : "Fetching Weather..."}
            </>
          ) : (
            <>
              <MapPin className="w-5 h-5 mr-2" />
              {userLocation
                ? "Refresh Location & Weather"
                : "Detect My Location & Run Analysis"}
            </>
          )}
        </Button>
        {locationError && (
          <p
            className="text-xs text-amber-400/80 flex items-center gap-1 pl-1"
            data-ocid="monitor.location.error_state"
          >
            <span>⚠️</span> {locationError}
          </p>
        )}
        {initializing && (
          <p
            className="text-xs text-cyan-400/60 pl-1"
            data-ocid="monitor.init.loading_state"
          >
            Detecting your location and fetching live weather data...
          </p>
        )}
      </div>

      {/* Location Badge */}
      {userLocation && (
        <div
          className="flex items-center gap-2 text-sm text-cyan-300 bg-cyan-400/10 border border-cyan-400/20 rounded-lg px-4 py-2"
          data-ocid="monitor.location.card"
        >
          <MapPin className="w-4 h-4 shrink-0" />
          <span className="font-medium">
            {locationName ||
              `${userLocation.lat.toFixed(4)}, ${userLocation.lon.toFixed(4)}`}
          </span>
          <span className="text-muted-foreground text-xs ml-auto font-mono">
            ({userLocation.lat.toFixed(4)}, {userLocation.lon.toFixed(4)})
          </span>
        </div>
      )}

      {/* Interactive Google Map */}
      <Card
        className="border border-border bg-card card-glow overflow-hidden"
        data-ocid="monitor.map.card"
      >
        <CardHeader className="pb-2 pt-4 px-4">
          <CardTitle className="text-base flex items-center gap-2">
            <MapPin className="w-4 h-4 text-cyan-400" />
            Location Map
            {isLoading && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground ml-1" />
            )}
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            {userLocation
              ? "Click anywhere on the map to analyse weather at that point"
              : "Allow location access to see map"}
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {!isMapLoaded ? (
            <div
              className="h-[300px] flex flex-col items-center justify-center text-muted-foreground bg-muted/20 rounded-b-xl"
              data-ocid="monitor.map.loading_state"
            >
              <Loader2 className="w-8 h-8 animate-spin mb-3 text-cyan-400" />
              <p className="text-sm">Loading Google Maps...</p>
            </div>
          ) : userLocation ? (
            <div
              className="w-full rounded-b-xl overflow-hidden"
              data-ocid="monitor.map.canvas_target"
            >
              <GoogleMap
                mapContainerStyle={MAP_CONTAINER_STYLE}
                center={mapCenter}
                zoom={13}
                onClick={handleMapClick}
                options={{
                  disableDefaultUI: false,
                  zoomControl: true,
                  streetViewControl: false,
                  mapTypeControl: false,
                  fullscreenControl: true,
                }}
              >
                <Marker
                  position={{ lat: userLocation.lat, lng: userLocation.lon }}
                  title={
                    locationName ||
                    `${userLocation.lat.toFixed(4)}, ${userLocation.lon.toFixed(4)}`
                  }
                />
              </GoogleMap>
            </div>
          ) : (
            <div
              className="h-[300px] flex flex-col items-center justify-center text-muted-foreground bg-muted/20 rounded-b-xl"
              data-ocid="monitor.map.empty_state"
            >
              <MapPin className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">Allow location access to see map</p>
              <p className="text-xs mt-1 opacity-60">
                Tap the button above to detect your location
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border border-border bg-card card-glow">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              Current Weather Values
              {isLoading && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {initializing && !userLocation ? (
              <div
                className="space-y-3"
                data-ocid="monitor.weather.loading_state"
              >
                {["Temperature", "Humidity", "Rainfall", "Wind Speed"].map(
                  (label) => (
                    <div
                      key={label}
                      className="flex justify-between items-center"
                    >
                      <span className="text-sm text-muted-foreground">
                        {label}
                      </span>
                      <div className="h-4 w-16 bg-muted/40 rounded animate-pulse" />
                    </div>
                  ),
                )}
              </div>
            ) : (
              [
                {
                  label: "Temperature",
                  value: weather.temperature,
                  unit: "°C",
                },
                { label: "Humidity", value: weather.humidity, unit: "%" },
                { label: "Rainfall", value: weather.rainfall, unit: "mm/h" },
                { label: "Wind Speed", value: weather.windSpeed, unit: "km/h" },
              ].map((metric) => (
                <div
                  key={metric.label}
                  className="flex justify-between items-center"
                >
                  <span className="text-sm text-muted-foreground">
                    {metric.label}
                  </span>
                  <span className="font-mono font-semibold text-foreground">
                    {metric.value.toFixed(1)}
                    <span className="text-muted-foreground text-xs ml-1">
                      {metric.unit}
                    </span>
                  </span>
                </div>
              ))
            )}

            <div className="pt-3 flex gap-2 flex-wrap">
              <Button
                size="sm"
                onClick={handleRunDetection}
                disabled={scanning || initializing}
                className="bg-primary text-primary-foreground"
                data-ocid="monitor.run_detection.primary_button"
              >
                {scanning ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    <PlayCircle className="w-3.5 h-3.5 mr-1.5" />
                    Run Detection
                  </>
                )}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleDangerScenario}
                className="border-destructive/50 text-destructive hover:bg-destructive/10"
                data-ocid="monitor.danger_scenario.secondary_button"
              >
                <Zap className="w-3.5 h-3.5 mr-1.5" />
                Danger Scenario
              </Button>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <Switch
                id="auto-scan"
                checked={autoScan}
                onCheckedChange={setAutoScan}
                data-ocid="monitor.autoscan.switch"
              />
              <Label
                htmlFor="auto-scan"
                className="text-sm flex items-center gap-1.5"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${autoScan ? "text-cyan-400 animate-spin" : "text-muted-foreground"}`}
                />
                Auto-Scan (30s)
              </Label>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border bg-card card-glow">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Detection Result</CardTitle>
          </CardHeader>
          <CardContent>
            {initializing ? (
              <div
                className="text-center py-8 text-muted-foreground text-sm"
                data-ocid="monitor.result.loading_state"
              >
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-cyan-400" />
                Fetching live weather data...
              </div>
            ) : !result ? (
              <div
                className="text-center py-8 text-muted-foreground text-sm"
                data-ocid="monitor.result.empty_state"
              >
                {userLocation
                  ? 'Press "Run Detection" to analyse current weather'
                  : "Allow location access to auto-detect with real data"}
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className={`rounded-xl p-4 border ${
                    result.isAnomaly
                      ? "bg-destructive/10 border-destructive/40"
                      : "bg-green-400/10 border-green-400/30"
                  }`}
                  data-ocid="monitor.result.card"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">
                      {result.isAnomaly ? "⚠️" : "✅"}
                    </span>
                    <div>
                      <p
                        className={`font-display font-bold text-lg ${
                          result.isAnomaly ? "text-red-400" : "text-green-400"
                        }`}
                      >
                        {result.isAnomaly
                          ? "ANOMALY DETECTED"
                          : "NORMAL CONDITIONS"}
                      </p>
                      {result.disasterType && (
                        <Badge className="mt-1 capitalize bg-destructive/20 text-red-300 border-destructive/40">
                          {result.disasterType}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground">Confidence</p>
                      <p className="font-bold text-cyan-400">
                        {result.confidence}%
                      </p>
                    </div>
                    {result.isAnomaly && (
                      <div>
                        <p className="text-muted-foreground">Time Remaining</p>
                        <p className="font-bold text-orange-400">
                          {result.timeRemainingHours}h
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {adminMode && result.isAnomaly && (
                  <Button
                    onClick={handleTriggerBackendAlert}
                    disabled={triggerAlert.isPending}
                    className="w-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    data-ocid="monitor.trigger_alert.primary_button"
                  >
                    {triggerAlert.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Triggering...
                      </>
                    ) : (
                      "🚨 Trigger Alert on Chain"
                    )}
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {result && (
        <Card className="border border-border bg-card card-glow">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">SHAP Feature Importance</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground mb-4">
              Positive values (red) push toward anomaly. Negative values (blue)
              push toward normal.
            </p>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart
                data={shapData}
                layout="vertical"
                margin={{ left: 20, right: 20 }}
              >
                <XAxis
                  type="number"
                  domain={[-1, 1]}
                  tick={{ fill: "oklch(0.65 0.02 250)", fontSize: 11 }}
                />
                <YAxis
                  dataKey="name"
                  type="category"
                  tick={{ fill: "oklch(0.65 0.02 250)", fontSize: 12 }}
                  width={90}
                />
                <Tooltip
                  formatter={(val: number) => [val.toFixed(3), "SHAP"]}
                  contentStyle={{
                    background: "oklch(0.17 0.04 243)",
                    border: "1px solid oklch(0.28 0.04 243)",
                    borderRadius: "8px",
                    color: "oklch(0.93 0.01 250)",
                  }}
                />
                <Bar dataKey="value" radius={4}>
                  {shapData.map((entry) => (
                    <Cell
                      key={`shap-cell-${entry.name}`}
                      fill={
                        entry.value >= 0
                          ? "oklch(0.63 0.22 27)"
                          : "oklch(0.55 0.19 267)"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Disaster Report Card */}
      {result?.isAnomaly && (
        <Card
          className="border border-red-500/30 bg-red-500/5 card-glow"
          data-ocid="monitor.disaster_report.card"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <span>📋</span> Disaster Report
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div className="bg-background/40 rounded-lg p-3 space-y-1">
                <p className="text-muted-foreground text-xs uppercase tracking-wide">
                  Location
                </p>
                <p className="font-medium text-foreground">
                  {locationName ||
                    (userLocation
                      ? `${userLocation.lat.toFixed(4)}, ${userLocation.lon.toFixed(4)}`
                      : "Unknown")}
                </p>
              </div>
              <div className="bg-background/40 rounded-lg p-3 space-y-1">
                <p className="text-muted-foreground text-xs uppercase tracking-wide">
                  Disaster Type
                </p>
                <p className="font-bold text-red-400 capitalize">
                  {result.disasterType}
                </p>
              </div>
              <div className="bg-background/40 rounded-lg p-3 space-y-1">
                <p className="text-muted-foreground text-xs uppercase tracking-wide">
                  Confidence
                </p>
                <p className="font-bold text-cyan-400">{result.confidence}%</p>
              </div>
              <div className="bg-background/40 rounded-lg p-3 space-y-1">
                <p className="text-muted-foreground text-xs uppercase tracking-wide">
                  Time Window
                </p>
                <p className="font-bold text-orange-400">
                  Expected within {result.timeRemainingHours}h
                </p>
              </div>
            </div>

            <div className="bg-background/40 rounded-lg p-3 space-y-2">
              <p className="text-muted-foreground text-xs uppercase tracking-wide mb-2">
                Weather Snapshot
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
                {[
                  {
                    label: "Temp",
                    value: `${weather.temperature.toFixed(1)}°C`,
                  },
                  {
                    label: "Humidity",
                    value: `${weather.humidity.toFixed(0)}%`,
                  },
                  {
                    label: "Rain",
                    value: `${weather.rainfall.toFixed(1)}mm/h`,
                  },
                  {
                    label: "Wind",
                    value: `${weather.windSpeed.toFixed(1)}km/h`,
                  },
                ].map((m) => (
                  <div key={m.label} className="text-center">
                    <p className="text-muted-foreground text-xs">{m.label}</p>
                    <p className="font-mono font-semibold">{m.value}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-background/40 rounded-lg p-3 space-y-1 text-sm">
              <p className="text-muted-foreground text-xs uppercase tracking-wide">
                SHAP Summary
              </p>
              <p className="text-foreground/80">
                Temperature:{" "}
                <span className="font-mono">
                  {result.shapValues.temperature.toFixed(3)}
                </span>
                {" · "}
                Humidity:{" "}
                <span className="font-mono">
                  {result.shapValues.humidity.toFixed(3)}
                </span>
                {" · "}
                Rainfall:{" "}
                <span className="font-mono">
                  {result.shapValues.rainfall.toFixed(3)}
                </span>
                {" · "}
                Wind:{" "}
                <span className="font-mono">
                  {result.shapValues.windSpeed.toFixed(3)}
                </span>
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Button
                size="lg"
                onClick={handleSendSms}
                className="flex-1 bg-green-600 hover:bg-green-500 text-white font-bold shadow-lg shadow-green-600/20"
                data-ocid="monitor.send_sms.primary_button"
              >
                <MessageSquare className="w-4 h-4 mr-2" />
                Send SMS Alert
              </Button>
              {adminMode && (
                <Button
                  size="lg"
                  onClick={handleTriggerBackendAlert}
                  disabled={triggerAlert.isPending}
                  className="flex-1 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  data-ocid="monitor.trigger_chain_alert.secondary_button"
                >
                  {triggerAlert.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Triggering...
                    </>
                  ) : (
                    "🚨 Trigger Alert on Chain"
                  )}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
