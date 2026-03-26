import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, MapPin, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { Location } from "../../backend";
import { useLocations, useUpdateLocation } from "../../hooks/useQueries";

const MOCK_USERS: Location[] = [
  {
    userId: "user_alice",
    lat: 40.7128,
    lon: -74.006,
    timestamp: BigInt(Date.now() * 1_000_000),
  },
  {
    userId: "user_bob",
    lat: 40.7589,
    lon: -73.9851,
    timestamp: BigInt((Date.now() - 120000) * 1_000_000),
  },
  {
    userId: "user_carol",
    lat: 40.6892,
    lon: -74.0445,
    timestamp: BigInt((Date.now() - 300000) * 1_000_000),
  },
  {
    userId: "user_dan",
    lat: 40.7282,
    lon: -73.7949,
    timestamp: BigInt((Date.now() - 600000) * 1_000_000),
  },
  {
    userId: "user_eve",
    lat: 40.6501,
    lon: -73.9496,
    timestamp: BigInt((Date.now() - 900000) * 1_000_000),
  },
];

function formatTimestamp(ts: bigint): string {
  const ms = Number(ts) / 1_000_000;
  const diff = Date.now() - ms;
  if (diff < 60000) return "Just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  return new Date(ms).toLocaleTimeString();
}

function getStatus(ts: bigint): { label: string; color: string } {
  const ms = Number(ts) / 1_000_000;
  const diff = Date.now() - ms;
  if (diff < 60000)
    return {
      label: "Online",
      color: "bg-green-400/10 border-green-400/30 text-green-300",
    };
  if (diff < 300000)
    return {
      label: "Recent",
      color: "bg-yellow-400/10 border-yellow-400/30 text-yellow-300",
    };
  return {
    label: "Offline",
    color: "bg-muted/50 border-border text-muted-foreground",
  };
}

export default function UsersTab() {
  const { data: locations, isLoading, refetch } = useLocations();
  const updateLocation = useUpdateLocation();

  const displayLocations =
    locations && locations.length > 0 ? locations : MOCK_USERS;

  const handleUpdateMyLocation = async () => {
    // NYC area random coords
    const lat = 40.6 + Math.random() * 0.3;
    const lon = -74.1 + Math.random() * 0.3;
    const userId = `web_user_${Date.now().toString(36)}`;
    try {
      await updateLocation.mutateAsync({ userId, lat, lon });
      toast.success(`Location updated: ${lat.toFixed(4)}, ${lon.toFixed(4)}`);
    } catch {
      toast.error("Failed to update location");
    }
  };

  return (
    <div className="space-y-6" data-ocid="users.section">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-2xl">User Locations</h2>
          <p className="text-muted-foreground text-sm mt-0.5">
            Real-time GPS tracking of registered users
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => refetch()}
            className="border-border"
            data-ocid="users.refresh.secondary_button"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Refresh
          </Button>
          <Button
            size="sm"
            onClick={handleUpdateMyLocation}
            disabled={updateLocation.isPending}
            className="bg-primary text-primary-foreground"
            data-ocid="users.update_location.primary_button"
          >
            {updateLocation.isPending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                Updating...
              </>
            ) : (
              <>
                <MapPin className="w-3.5 h-3.5 mr-1.5" />
                Update My Location
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden card-glow">
        {isLoading ? (
          <div className="p-4 space-y-3" data-ocid="users.loading_state">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : displayLocations.length === 0 ? (
          <div
            className="text-center py-12 text-muted-foreground"
            data-ocid="users.empty_state"
          >
            <MapPin className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p>No users tracked yet</p>
          </div>
        ) : (
          <Table data-ocid="users.table">
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground">User ID</TableHead>
                <TableHead className="text-muted-foreground">
                  Latitude
                </TableHead>
                <TableHead className="text-muted-foreground">
                  Longitude
                </TableHead>
                <TableHead className="text-muted-foreground">
                  Last Seen
                </TableHead>
                <TableHead className="text-muted-foreground">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayLocations.map((loc, i) => {
                const status = getStatus(loc.timestamp);
                return (
                  <TableRow
                    key={loc.userId}
                    className="border-border hover:bg-muted/20"
                    data-ocid={`users.row.item.${i + 1}`}
                  >
                    <TableCell className="font-mono text-sm text-cyan-400">
                      {loc.userId}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {loc.lat.toFixed(4)}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {loc.lon.toFixed(4)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatTimestamp(loc.timestamp)}
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-xs ${status.color}`}>
                        {status.label}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        {locations && locations.length === 0
          ? "Showing mock seed data. Real locations will appear after users register."
          : `Tracking ${displayLocations.length} user${displayLocations.length !== 1 ? "s" : ""}`}
      </p>
    </div>
  );
}
