import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CloudRain,
  Droplets,
  Minus,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Wind,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useActiveAlerts } from "../../hooks/useQueries";
import { generateMockWeather } from "../../utils/anomalyDetection";

interface WeatherCard {
  label: string;
  unit: string;
  icon: React.ElementType;
  valueKey: "temperature" | "humidity" | "rainfall" | "windSpeed";
  normalRange: [number, number];
  warnRange: [number, number];
}

const cards: WeatherCard[] = [
  {
    label: "Temperature",
    unit: "°C",
    icon: Thermometer,
    valueKey: "temperature",
    normalRange: [15, 35],
    warnRange: [35, 42],
  },
  {
    label: "Humidity",
    unit: "%",
    icon: Droplets,
    valueKey: "humidity",
    normalRange: [40, 75],
    warnRange: [75, 88],
  },
  {
    label: "Rainfall",
    unit: "mm/h",
    icon: CloudRain,
    valueKey: "rainfall",
    normalRange: [0, 20],
    warnRange: [20, 50],
  },
  {
    label: "Wind Speed",
    unit: "km/h",
    icon: Wind,
    valueKey: "windSpeed",
    normalRange: [0, 40],
    warnRange: [40, 80],
  },
];

function getColor(
  value: number,
  normal: [number, number],
  warn: [number, number],
): string {
  if (value >= normal[0] && value <= normal[1]) return "text-green-400";
  if (value >= warn[0] && value <= warn[1]) return "text-yellow-400";
  return "text-red-400";
}

function getBgColor(
  value: number,
  normal: [number, number],
  warn: [number, number],
): string {
  if (value >= normal[0] && value <= normal[1])
    return "bg-green-400/10 border-green-400/20";
  if (value >= warn[0] && value <= warn[1])
    return "bg-yellow-400/10 border-yellow-400/20";
  return "bg-red-400/10 border-red-400/20";
}

export default function OverviewTab() {
  const [weather, setWeather] = useState(generateMockWeather(false));
  const [prevWeather, setPrevWeather] = useState(generateMockWeather(false));
  const [lastScan, setLastScan] = useState(new Date());
  const { data: activeAlerts } = useActiveAlerts();

  useEffect(() => {
    const interval = setInterval(() => {
      setPrevWeather(weather);
      setWeather(generateMockWeather(false));
      setLastScan(new Date());
    }, 5000);
    return () => clearInterval(interval);
  }, [weather]);

  const getTrend = (current: number, prev: number) => {
    const diff = current - prev;
    if (Math.abs(diff) < 0.5)
      return <Minus className="w-3.5 h-3.5 text-muted-foreground" />;
    if (diff > 0) return <TrendingUp className="w-3.5 h-3.5 text-red-400" />;
    return <TrendingDown className="w-3.5 h-3.5 text-green-400" />;
  };

  return (
    <div className="space-y-6" data-ocid="overview.section">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-2xl">System Overview</h2>
          <p className="text-muted-foreground text-sm mt-0.5">
            Live weather metrics and monitoring status
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <Badge
            variant="outline"
            className="border-green-400/30 text-green-400"
          >
            Monitoring Active
          </Badge>
        </div>
      </div>

      {/* Alert count */}
      {(activeAlerts?.length ?? 0) > 0 && (
        <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-4 flex items-center gap-3">
          <span className="text-2xl">⚠️</span>
          <div>
            <p className="font-semibold text-destructive-foreground">
              {activeAlerts?.length} Active Alert
              {activeAlerts!.length !== 1 ? "s" : ""}
            </p>
            <p className="text-sm text-muted-foreground">
              Switch to the Alerts tab for details.
            </p>
          </div>
        </div>
      )}

      {/* Weather metric cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          const value = weather[card.valueKey];
          const prev = prevWeather[card.valueKey];
          const colorClass = getColor(value, card.normalRange, card.warnRange);
          const bgClass = getBgColor(value, card.normalRange, card.warnRange);

          return (
            <Card
              key={card.label}
              className={`border card-glow ${bgClass}`}
              data-ocid={`overview.${card.valueKey.toLowerCase()}.card`}
            >
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${colorClass}`} />
                    {card.label}
                  </span>
                  {getTrend(value, prev)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className={`font-display font-bold text-3xl ${colorClass}`}
                >
                  {value.toFixed(1)}
                  <span className="text-base font-normal text-muted-foreground ml-1">
                    {card.unit}
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Status info */}
      <Card className="border border-border bg-card card-glow">
        <CardContent className="p-4">
          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground mb-1">Monitoring Status</p>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="font-medium text-green-400">Online</span>
              </div>
            </div>
            <div>
              <p className="text-muted-foreground mb-1">Last Scan</p>
              <p className="font-medium">{lastScan.toLocaleTimeString()}</p>
            </div>
            <div>
              <p className="text-muted-foreground mb-1">Active Alerts</p>
              <p className="font-medium">{activeAlerts?.length ?? 0}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
