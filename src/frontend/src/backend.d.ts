import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface Location {
    lat: number;
    lon: number;
    userId: string;
    timestamp: bigint;
}
export interface Alert {
    id: string;
    epicenterLat: number;
    epicenterLon: number;
    shapTemp: number;
    shapWindSpeed: number;
    active: boolean;
    timeRemainingHours: number;
    shapHumidity: number;
    disasterType: string;
    timestamp: bigint;
    evacuationRoute: string;
    shapRainfall: number;
}
export interface UserProfile {
    name: string;
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    dismissAlert(alertId: string): Promise<boolean>;
    getActiveAlerts(): Promise<Array<Alert>>;
    getAllAlerts(): Promise<Array<Alert>>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getLocations(): Promise<Array<Location>>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    isCallerAdmin(): Promise<boolean>;
    saveCallerUserProfile(profile: UserProfile): Promise<void>;
    triggerAlert(disasterType: string, epicenterLat: number, epicenterLon: number, timeRemainingHours: number, shapTemp: number, shapHumidity: number, shapRainfall: number, shapWindSpeed: number, evacuationRoute: string): Promise<string>;
    updateLocation(userId: string, lat: number, lon: number): Promise<void>;
}
