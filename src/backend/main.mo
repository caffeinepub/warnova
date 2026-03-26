import Map "mo:core/Map";
import Time "mo:core/Time";
import Int "mo:core/Int";
import Runtime "mo:core/Runtime";
import Float "mo:core/Float";
import Principal "mo:core/Principal";
import Order "mo:core/Order";
import Array "mo:core/Array";
import Text "mo:core/Text";
import Iter "mo:core/Iter";
import MixinAuthorization "authorization/MixinAuthorization";
import AccessControl "authorization/access-control";

actor {
  let accessControlState = AccessControl.initState();
  include MixinAuthorization(accessControlState);

  public type UserProfile = {
    name : Text;
  };

  type Location = {
    userId : Text;
    lat : Float;
    lon : Float;
    timestamp : Int;
  };

  type Alert = {
    id : Text;
    disasterType : Text;
    epicenterLat : Float;
    epicenterLon : Float;
    timeRemainingHours : Float;
    shapTemp : Float;
    shapHumidity : Float;
    shapRainfall : Float;
    shapWindSpeed : Float;
    evacuationRoute : Text;
    active : Bool;
    timestamp : Int;
  };

  module Location {
    public func compare(loc1 : Location, loc2 : Location) : Order.Order {
      Int.compare(loc1.timestamp, loc2.timestamp);
    };
  };

  module Alert {
    public func compare(alert1 : Alert, alert2 : Alert) : Order.Order {
      Text.compare(alert1.id, alert2.id);
    };

    public func compareByTimestamp(alert1 : Alert, alert2 : Alert) : Order.Order {
      Int.compare(alert2.timestamp, alert1.timestamp);
    };

    public func compareByDisasterType(alert1 : Alert, alert2 : Alert) : Order.Order {
      Text.compare(alert1.disasterType, alert2.disasterType);
    };
  };

  let userProfiles = Map.empty<Principal, UserProfile>();
  let locations = Map.empty<Text, Location>();
  let alerts = Map.empty<Text, Alert>();

  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can access profiles");
    };
    userProfiles.get(caller);
  };

  public query ({ caller }) func getUserProfile(user : Principal) : async ?UserProfile {
    if (caller != user and not AccessControl.isAdmin(accessControlState, caller)) {
      Runtime.trap("Unauthorized: Can only view your own profile");
    };
    userProfiles.get(user);
  };

  public shared ({ caller }) func saveCallerUserProfile(profile : UserProfile) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can save profiles");
    };
    userProfiles.add(caller, profile);
  };

  public shared ({ caller }) func updateLocation(userId : Text, lat : Float, lon : Float) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can update location");
    };
    let location : Location = {
      userId;
      lat;
      lon;
      timestamp = Time.now();
    };
    locations.add(userId, location);
  };

  public query func getLocations() : async [Location] {
    locations.values().sort().toArray();
  };

  public query func getActiveAlerts() : async [Alert] {
    alerts.values().filter(func(a) { a.active }).sort(Alert.compareByTimestamp).toArray();
  };

  public query func getAllAlerts() : async [Alert] {
    alerts.values().sort(Alert.compareByTimestamp).toArray();
  };

  public shared ({ caller }) func triggerAlert(
    disasterType : Text,
    epicenterLat : Float,
    epicenterLon : Float,
    timeRemainingHours : Float,
    shapTemp : Float,
    shapHumidity : Float,
    shapRainfall : Float,
    shapWindSpeed : Float,
    evacuationRoute : Text,
  ) : async Text {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can trigger alerts");
    };
    let alertId = Time.now().toText();
    let alert : Alert = {
      id = alertId;
      disasterType;
      epicenterLat;
      epicenterLon;
      timeRemainingHours;
      shapTemp;
      shapHumidity;
      shapRainfall;
      shapWindSpeed;
      evacuationRoute;
      active = true;
      timestamp = Time.now();
    };
    alerts.add(alertId, alert);
    alertId;
  };

  public shared ({ caller }) func dismissAlert(alertId : Text) : async Bool {
    if (not (AccessControl.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can dismiss alerts");
    };
    switch (alerts.get(alertId)) {
      case (null) { false };
      case (?alert) {
        let updatedAlert = { alert with active = false };
        alerts.add(alertId, updatedAlert);
        true;
      };
    };
  };
};
