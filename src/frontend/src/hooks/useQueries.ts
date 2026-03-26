import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Alert, Location } from "../backend";
import { useActor } from "./useActor";

export function useActiveAlerts() {
  const { actor, isFetching } = useActor();
  return useQuery<Alert[]>({
    queryKey: ["activeAlerts"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getActiveAlerts();
    },
    enabled: !!actor && !isFetching,
    refetchInterval: 10000,
  });
}

export function useAllAlerts() {
  const { actor, isFetching } = useActor();
  return useQuery<Alert[]>({
    queryKey: ["allAlerts"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAllAlerts();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useLocations() {
  const { actor, isFetching } = useActor();
  return useQuery<Location[]>({
    queryKey: ["locations"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getLocations();
    },
    enabled: !!actor && !isFetching,
    refetchInterval: 15000,
  });
}

export function useIsAdmin() {
  const { actor, isFetching } = useActor();
  return useQuery<boolean>({
    queryKey: ["isAdmin"],
    queryFn: async () => {
      if (!actor) return false;
      return actor.isCallerAdmin();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useDismissAlert() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  return useMutation<boolean, Error, string>({
    mutationFn: async (alertId: string) => {
      if (!actor) throw new Error("Not connected");
      return actor.dismissAlert(alertId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activeAlerts"] });
      queryClient.invalidateQueries({ queryKey: ["allAlerts"] });
    },
  });
}

export function useUpdateLocation() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  return useMutation<void, Error, { userId: string; lat: number; lon: number }>(
    {
      mutationFn: async ({ userId, lat, lon }) => {
        if (!actor) throw new Error("Not connected");
        return actor.updateLocation(userId, lat, lon);
      },
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["locations"] });
      },
    },
  );
}

export function useTriggerAlert() {
  const { actor } = useActor();
  const queryClient = useQueryClient();
  return useMutation<
    string,
    Error,
    {
      disasterType: string;
      epicenterLat: number;
      epicenterLon: number;
      timeRemainingHours: number;
      shapTemp: number;
      shapHumidity: number;
      shapRainfall: number;
      shapWindSpeed: number;
      evacuationRoute: string;
    }
  >({
    mutationFn: async (params) => {
      if (!actor) throw new Error("Not connected");
      return actor.triggerAlert(
        params.disasterType,
        params.epicenterLat,
        params.epicenterLon,
        params.timeRemainingHours,
        params.shapTemp,
        params.shapHumidity,
        params.shapRainfall,
        params.shapWindSpeed,
        params.evacuationRoute,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activeAlerts"] });
      queryClient.invalidateQueries({ queryKey: ["allAlerts"] });
    },
  });
}
