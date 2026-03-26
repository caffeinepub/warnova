import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, MapPin, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import type { Alert } from "../../backend";
import {
  useActiveAlerts,
  useAllAlerts,
  useDismissAlert,
} from "../../hooks/useQueries";

const disasterColors: Record<string, string> = {
  flood: "bg-cyan-400/10 border-cyan-400/40 text-cyan-300",
  storm: "bg-purple-500/10 border-purple-500/40 text-purple-300",
  heatwave: "bg-orange-400/10 border-orange-400/40 text-orange-300",
  earthquake: "bg-red-500/10 border-red-500/40 text-red-300",
  tornado: "bg-yellow-400/10 border-yellow-400/40 text-yellow-300",
};

function getBadgeStyle(disasterType: string): string {
  return (
    disasterColors[disasterType.toLowerCase()] ??
    "bg-muted/50 border-border text-muted-foreground"
  );
}

function formatTimestamp(ts: bigint): string {
  const ms = Number(ts) / 1_000_000;
  return new Date(ms).toLocaleString();
}

interface AlertCardProps {
  alert: Alert;
  adminMode: boolean;
  onDismiss: (id: string) => void;
  isDismissing: boolean;
  index: number;
}

function AlertCard({
  alert,
  adminMode,
  onDismiss,
  isDismissing,
  index,
}: AlertCardProps) {
  return (
    <Card
      className={`border card-glow ${getBadgeStyle(alert.disasterType)}`}
      data-ocid={`alerts.item.${index}`}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xl">
                {alert.disasterType === "flood"
                  ? "🌊"
                  : alert.disasterType === "storm"
                    ? "⛈️"
                    : alert.disasterType === "heatwave"
                      ? "🌡️"
                      : alert.disasterType === "earthquake"
                        ? "🌍"
                        : "🌪️"}
              </span>
              <Badge
                className={`capitalize ${getBadgeStyle(alert.disasterType)}`}
              >
                {alert.disasterType}
              </Badge>
              {alert.active && (
                <Badge className="bg-green-400/10 border-green-400/30 text-green-300 animate-pulse">
                  ACTIVE
                </Badge>
              )}
            </div>
            <div className="grid sm:grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">Time Remaining</p>
                <p className="font-bold text-orange-400">
                  {alert.timeRemainingHours.toFixed(1)}h
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Epicenter</p>
                <p className="font-mono text-xs">
                  {alert.epicenterLat.toFixed(4)},{" "}
                  {alert.epicenterLon.toFixed(4)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Alert ID</p>
                <p className="font-mono text-xs truncate">
                  {alert.id.slice(0, 12)}...
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                className="border-cyan-400/40 text-cyan-400 hover:bg-cyan-400/10"
                onClick={() => window.open(alert.evacuationRoute, "_blank")}
                data-ocid={`alerts.evacuation.secondary_button.${index}`}
              >
                <MapPin className="w-3.5 h-3.5 mr-1.5" />
                Get Evacuation Route
              </Button>
              {adminMode && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isDismissing}
                  onClick={() => onDismiss(alert.id)}
                  className="border-destructive/50 text-destructive hover:bg-destructive/10"
                  data-ocid={`alerts.dismiss.delete_button.${index}`}
                >
                  {isDismissing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <>
                      <X className="w-3.5 h-3.5 mr-1" />
                      Dismiss
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface Props {
  adminMode: boolean;
}

export default function AlertsTab({ adminMode }: Props) {
  const {
    data: activeAlerts,
    isLoading: loadingActive,
    refetch: refetchActive,
  } = useActiveAlerts();
  const {
    data: allAlerts,
    isLoading: loadingAll,
    refetch: refetchAll,
  } = useAllAlerts();
  const dismissAlert = useDismissAlert();

  const handleDismiss = async (id: string) => {
    try {
      await dismissAlert.mutateAsync(id);
      toast.success("Alert dismissed");
    } catch {
      toast.error("Failed to dismiss alert");
    }
  };

  const handleRefresh = () => {
    refetchActive();
    refetchAll();
  };

  return (
    <div className="space-y-6" data-ocid="alerts.section">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-2xl">Disaster Alerts</h2>
          <p className="text-muted-foreground text-sm mt-0.5">
            Active and historical disaster alerts
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleRefresh}
          className="border-border"
          data-ocid="alerts.refresh.secondary_button"
        >
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Refresh
        </Button>
      </div>

      {/* Active alerts */}
      <section>
        <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3">
          Active Alerts ({activeAlerts?.length ?? 0})
        </h3>
        {loadingActive ? (
          <div className="space-y-3" data-ocid="alerts.loading_state">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))}
          </div>
        ) : !activeAlerts?.length ? (
          <div
            className="text-center py-12 border border-border rounded-xl bg-muted/20 text-muted-foreground"
            data-ocid="alerts.empty_state"
          >
            <span className="text-4xl block mb-2">🛡️</span>
            <p className="font-semibold">No active alerts</p>
            <p className="text-sm mt-1">All clear — no disasters detected</p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeAlerts.map((alert, i) => (
              <AlertCard
                key={alert.id}
                alert={alert}
                adminMode={adminMode}
                onDismiss={handleDismiss}
                isDismissing={dismissAlert.isPending}
                index={i + 1}
              />
            ))}
          </div>
        )}
      </section>

      {/* Alert history */}
      <section>
        <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-3">
          Alert History ({allAlerts?.length ?? 0})
        </h3>
        {loadingAll ? (
          <Skeleton className="h-20 rounded-xl" />
        ) : !allAlerts?.length ? (
          <p
            className="text-muted-foreground text-sm"
            data-ocid="alerts.history.empty_state"
          >
            No alerts recorded yet.
          </p>
        ) : (
          <div className="space-y-2">
            {allAlerts.map((alert, i) => (
              <div
                key={alert.id}
                className="flex items-center justify-between p-3 bg-muted/30 border border-border rounded-lg text-sm"
                data-ocid={`alerts.history.item.${i + 1}`}
              >
                <div className="flex items-center gap-3">
                  <Badge
                    className={`capitalize text-xs ${getBadgeStyle(alert.disasterType)}`}
                  >
                    {alert.disasterType}
                  </Badge>
                  <span className="text-muted-foreground text-xs">
                    {formatTimestamp(alert.timestamp)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    className={`text-xs ${
                      alert.active
                        ? "bg-green-400/10 border-green-400/30 text-green-300"
                        : "bg-muted/50 text-muted-foreground"
                    }`}
                  >
                    {alert.active ? "active" : "resolved"}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
