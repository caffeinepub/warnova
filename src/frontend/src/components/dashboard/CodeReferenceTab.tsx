import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const FLASK_CODE = `"""
DisasterGuard AI - Flask Backend
Requirements: flask, scikit-learn, shap, firebase-admin, flask-cors
Install: pip install flask scikit-learn shap firebase-admin flask-cors
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
from sklearn.ensemble import IsolationForest
import shap
import firebase_admin
from firebase_admin import credentials, messaging
from math import radians, sin, cos, sqrt, atan2
import time
import os

app = Flask(__name__)
CORS(app)

# ── In-memory storage ────────────────────────────────────────────────
users = {}   # { user_id: {lat, lon, timestamp, fcm_token} }
alerts = []  # list of alert dicts

# ── Firebase Admin SDK Init ──────────────────────────────────────────
cred = credentials.Certificate("serviceAccountKey.json")
firebase_admin.initialize_app(cred)

# ── Train Isolation Forest on normal weather data ────────────────────
np.random.seed(42)
normal_data = np.column_stack([
    np.random.uniform(15, 30, 500),
    np.random.uniform(40, 70, 500),
    np.random.uniform(0, 10, 500),
    np.random.uniform(0, 30, 500),
])
model = IsolationForest(contamination=0.05, random_state=42)
model.fit(normal_data)
explainer = shap.TreeExplainer(model)

def haversine_km(lat1, lon1, lat2, lon2):
    R = 6371
    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)
    a = sin(dlat/2)**2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon/2)**2
    return R * 2 * atan2(sqrt(a), sqrt(1 - a))

def classify_disaster(temp, humidity, rain, wind):
    if rain > 50 and humidity > 85:
        return "flood", max(1.0, 24 - rain / 5)
    elif wind > 80 and rain > 30:
        return "storm", max(0.5, 12 - wind / 20)
    elif temp > 40 and humidity < 20:
        return "heatwave", max(2.0, 48 - temp)
    elif wind > 100:
        return "tornado", max(0.25, 6 - wind / 40)
    return "unknown", 6.0

def get_evacuation_route(lat, lon):
    safe_lat, safe_lon = 40.7589, -73.9851
    return (f"https://www.google.com/maps/dir/{lat},{lon}/{safe_lat},{safe_lon}"
            f"/@{lat},{lon},12z/data=!3m1!4b1!4m2!4m1!3e0")

@app.route("/update_location", methods=["POST"])
def update_location():
    data = request.json
    user_id = data.get("user_id")
    lat = float(data.get("lat"))
    lon = float(data.get("lon"))
    fcm_token = data.get("fcm_token", "")
    users[user_id] = {"lat": lat, "lon": lon, "timestamp": time.time(), "fcm_token": fcm_token}
    return jsonify({"status": "ok", "user_id": user_id})

@app.route("/alert_auto", methods=["GET"])
def alert_auto():
    temp = float(request.args.get("temp", np.random.uniform(10, 45)))
    humidity = float(request.args.get("humidity", np.random.uniform(20, 95)))
    rain = float(request.args.get("rain", np.random.uniform(0, 80)))
    wind = float(request.args.get("wind", np.random.uniform(0, 120)))

    features = np.array([[temp, humidity, rain, wind]])
    prediction = model.predict(features)[0]
    score = model.decision_function(features)[0]
    shap_values = explainer.shap_values(features)[0]

    is_anomaly = prediction == -1
    result = {
        "is_anomaly": is_anomaly,
        "anomaly_score": float(score),
        "weather": {"temperature": temp, "humidity": humidity, "rainfall": rain, "wind_speed": wind},
        "shap_values": {
            "temperature": float(shap_values[0]),
            "humidity": float(shap_values[1]),
            "rainfall": float(shap_values[2]),
            "wind_speed": float(shap_values[3])
        }
    }

    if is_anomaly:
        disaster_type, time_remaining = classify_disaster(temp, humidity, rain, wind)
        evac_url = get_evacuation_route(40.7128, -74.0060)
        result.update({
            "disaster_type": disaster_type,
            "time_remaining_hours": time_remaining,
            "evacuation_route": evac_url,
            "confidence": min(99, int(abs(score) * 50 + 70))
        })
        _send_fcm_topic(disaster_type, time_remaining, evac_url)

    return jsonify(result)

@app.route("/send_alert", methods=["POST"])
def send_alert():
    data = request.json
    disaster_type = data.get("disaster_type", "unknown")
    epicenter_lat = float(data.get("epicenter_lat", 40.7128))
    epicenter_lon = float(data.get("epicenter_lon", -74.0060))
    time_remaining = float(data.get("time_remaining_hours", 6.0))
    radius_km = float(data.get("radius_km", 50.0))

    evac_url = get_evacuation_route(epicenter_lat, epicenter_lon)
    nearby = [
        uid for uid, loc in users.items()
        if haversine_km(epicenter_lat, epicenter_lon, loc["lat"], loc["lon"]) <= radius_km
    ]

    alert = {
        "id": str(int(time.time())),
        "disaster_type": disaster_type,
        "epicenter": {"lat": epicenter_lat, "lon": epicenter_lon},
        "time_remaining_hours": time_remaining,
        "affected_users": nearby,
        "evacuation_route": evac_url,
        "timestamp": time.time()
    }
    alerts.append(alert)
    _send_fcm_topic(disaster_type, time_remaining, evac_url)

    for uid in nearby:
        token = users[uid].get("fcm_token", "")
        if token:
            _send_fcm_token(token, disaster_type, time_remaining, evac_url)

    return jsonify({
        "status": "alert_sent",
        "alert_id": alert["id"],
        "notified_users": len(nearby),
        "evacuation_route": evac_url
    })

def _send_fcm_topic(disaster_type, time_remaining, evac_url):
    message = messaging.Message(
        notification=messaging.Notification(
            title=f"\u26a0\ufe0f DISASTER ALERT: {disaster_type.upper()}",
            body=f"Estimated time: {time_remaining:.1f} hours. Evacuate now!"
        ),
        data={"disaster_type": disaster_type, "time_remaining": str(time_remaining), "evacuation_route": evac_url},
        topic="all_users"
    )
    messaging.send(message)

def _send_fcm_token(token, disaster_type, time_remaining, evac_url):
    message = messaging.Message(
        notification=messaging.Notification(
            title=f"\u26a0\ufe0f {disaster_type.upper()} ALERT",
            body=f"Evacuate in {time_remaining:.1f} hours!"
        ),
        data={"disaster_type": disaster_type, "time_remaining": str(time_remaining), "evacuation_route": evac_url},
        token=token
    )
    messaging.send(message)

if __name__ == "__main__":
    app.run(debug=True, port=5000)
`;

const ANDROID_USER_CODE = `// ============================================================
// DisasterGuard AI - Android User App
// File: app/src/main/java/com/disasterguard/user/
// ============================================================

package com.disasterguard.user

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.*
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import com.google.android.gms.location.*
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.messaging.FirebaseMessaging
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException

class MainActivity : AppCompatActivity() {
    private lateinit var auth: FirebaseAuth
    private lateinit var fusedLocationClient: FusedLocationProviderClient
    private val client = OkHttpClient()
    private val BACKEND_URL = "https://your-backend.onrender.com"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        auth = FirebaseAuth.getInstance()
        fusedLocationClient = LocationServices.getFusedLocationProviderClient(this)
        FirebaseMessaging.getInstance().subscribeToTopic("all_users")
            .addOnCompleteListener { task ->
                if (task.isSuccessful) Toast.makeText(this, "Subscribed to alerts", Toast.LENGTH_SHORT).show()
            }
        startLocationUpdates()
    }

    private fun startLocationUpdates() {
        if (ActivityCompat.checkSelfPermission(this,
                Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.ACCESS_FINE_LOCATION), 1001)
            return
        }
        val locationRequest = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 30_000L)
            .setMinUpdateIntervalMillis(15_000L).build()
        fusedLocationClient.requestLocationUpdates(locationRequest,
            object : LocationCallback() {
                override fun onLocationResult(result: LocationResult) {
                    result.lastLocation?.let { loc -> sendLocationToBackend(loc.latitude, loc.longitude) }
                }
            }, mainLooper)
    }

    private fun sendLocationToBackend(lat: Double, lon: Double) {
        val userId = auth.currentUser?.uid ?: return
        val json = JSONObject().apply { put("user_id", userId); put("lat", lat); put("lon", lon) }
        val body = json.toString().toRequestBody("application/json".toMediaType())
        val request = Request.Builder().url("$BACKEND_URL/update_location").post(body).build()
        client.newCall(request).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) {
                runOnUiThread { Toast.makeText(this@MainActivity, "Location update failed", Toast.LENGTH_SHORT).show() }
            }
            override fun onResponse(call: Call, response: Response) {}
        })
    }
}

class AlertActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_alert)
        val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            (getSystemService(VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
        } else {
            @Suppress("DEPRECATION") getSystemService(VIBRATOR_SERVICE) as Vibrator
        }
        vibrator.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 500, 200, 500, 200, 1000), -1))
        val disasterType = intent.getStringExtra("disaster_type") ?: "Unknown"
        val timeRemaining = intent.getStringExtra("time_remaining") ?: "N/A"
        val evacuationRoute = intent.getStringExtra("evacuation_route") ?: ""
        // tvDisasterType.text = "\u26a0\ufe0f \${disasterType.uppercase()}"
        // tvTimeRemaining.text = "Time Remaining: $timeRemaining hours"
        // btnEvacuate.setOnClickListener { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(evacuationRoute))) }
    }
}

class MyFirebaseMessagingService : com.google.firebase.messaging.FirebaseMessagingService() {
    override fun onMessageReceived(remoteMessage: com.google.firebase.messaging.RemoteMessage) {
        val data = remoteMessage.data
        val disasterType = data["disaster_type"] ?: "Unknown"
        val timeRemaining = data["time_remaining"] ?: "N/A"
        val evacuationRoute = data["evacuation_route"] ?: ""
        val notificationManager = getSystemService(NOTIFICATION_SERVICE) as android.app.NotificationManager
        val channelId = "disaster_alerts"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = android.app.NotificationChannel(channelId, "Disaster Alerts",
                android.app.NotificationManager.IMPORTANCE_HIGH).apply { enableVibration(true) }
            notificationManager.createNotificationChannel(channel)
        }
        val intent = Intent(this, AlertActivity::class.java).apply {
            putExtra("disaster_type", disasterType)
            putExtra("time_remaining", timeRemaining)
            putExtra("evacuation_route", evacuationRoute)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = android.app.PendingIntent.getActivity(this, 0, intent,
            android.app.PendingIntent.FLAG_UPDATE_CURRENT or android.app.PendingIntent.FLAG_IMMUTABLE)
        val notification = androidx.core.app.NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentTitle("\u26a0\ufe0f DISASTER ALERT: \${disasterType.uppercase()}")
            .setContentText("Evacuate in $timeRemaining hours!")
            .setPriority(androidx.core.app.NotificationCompat.PRIORITY_MAX)
            .setContentIntent(pendingIntent).setAutoCancel(true).build()
        notificationManager.notify(System.currentTimeMillis().toInt(), notification)
        startActivity(intent)
    }
}
`;

const ANDROID_ADMIN_CODE = `// ============================================================
// DisasterGuard AI - Android Admin App
// File: app/src/main/java/com/disasterguard/admin/
// ============================================================

package com.disasterguard.admin

import android.os.Bundle
import android.widget.*
import androidx.appcompat.app.AppCompatActivity
import okhttp3.*
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException

class AdminMainActivity : AppCompatActivity() {
    private val client = OkHttpClient()
    private val BACKEND_URL = "https://your-backend.onrender.com"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_admin_main)
        val btnSendAlert = findViewById<Button>(R.id.btnSendAlert)
        val spinnerDisaster = findViewById<Spinner>(R.id.spinnerDisasterType)
        val etEpicenterLat = findViewById<EditText>(R.id.etEpicenterLat)
        val etEpicenterLon = findViewById<EditText>(R.id.etEpicenterLon)
        val etTimeRemaining = findViewById<EditText>(R.id.etTimeRemaining)
        val tvStatus = findViewById<TextView>(R.id.tvStatus)
        val disasterTypes = arrayOf("flood", "storm", "heatwave", "earthquake", "tornado")
        spinnerDisaster.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, disasterTypes)
        btnSendAlert.setOnClickListener {
            val disasterType = spinnerDisaster.selectedItem.toString()
            val lat = etEpicenterLat.text.toString().toDoubleOrNull() ?: 40.7128
            val lon = etEpicenterLon.text.toString().toDoubleOrNull() ?: -74.0060
            val timeRemaining = etTimeRemaining.text.toString().toDoubleOrNull() ?: 6.0
            sendAlert(disasterType, lat, lon, timeRemaining) { success, message ->
                runOnUiThread {
                    tvStatus.text = if (success) "\u2705 Alert sent: $message" else "\u274c Error: $message"
                    tvStatus.setTextColor(if (success) android.graphics.Color.GREEN else android.graphics.Color.RED)
                }
            }
        }
    }

    private fun sendAlert(disasterType: String, lat: Double, lon: Double,
            timeRemaining: Double, callback: (Boolean, String) -> Unit) {
        val json = JSONObject().apply {
            put("disaster_type", disasterType); put("epicenter_lat", lat)
            put("epicenter_lon", lon); put("time_remaining_hours", timeRemaining); put("radius_km", 100.0)
        }
        val body = json.toString().toRequestBody("application/json".toMediaType())
        val request = Request.Builder().url("$BACKEND_URL/send_alert").post(body).build()
        client.newCall(request).enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) { callback(false, e.message ?: "Network error") }
            override fun onResponse(call: Call, response: Response) {
                val body = response.body?.string() ?: ""
                val result = JSONObject(body)
                callback(response.isSuccessful, "Notified \${result.optInt("notified_users", 0)} users")
            }
        })
    }
}
`;

const SETUP_GUIDE = `# DisasterGuard AI — Setup Instructions

## Prerequisites
- Python 3.9+
- Android Studio (Hedgehog or newer)
- Firebase project with Authentication + Cloud Messaging
- Google Maps API key

## 1. Flask Backend Setup

### Install dependencies
  pip install flask flask-cors scikit-learn shap firebase-admin

### Firebase Setup
  1. Go to Firebase Console → Project Settings → Service Accounts
  2. Click Generate new private key → download serviceAccountKey.json
  3. Place serviceAccountKey.json in backend project root

### Environment Variables
  FLASK_ENV=development
  GOOGLE_MAPS_API_KEY=your_key_here

### Run locally
  python app.py

### Deploy to Render
  1. Push code to GitHub
  2. Go to render.com → New Web Service
  3. Build command: pip install -r requirements.txt
  4. Start command: gunicorn app:app

## 2. Android User App Setup

### build.gradle dependencies
  implementation 'com.google.firebase:firebase-messaging:23.4.0'
  implementation 'com.google.firebase:firebase-auth:22.3.0'
  implementation 'com.squareup.okhttp3:okhttp:4.12.0'
  implementation 'com.google.android.gms:play-services-location:21.1.0'

### google-services.json
  1. Firebase Console → Project Settings → Android app
  2. Download google-services.json and place in app/ directory

### Permissions
  android.permission.ACCESS_FINE_LOCATION
  android.permission.VIBRATE
  android.permission.INTERNET

## 3. Firebase Cloud Messaging

### Send test notification
  curl -X POST https://fcm.googleapis.com/fcm/send
  -H Authorization: key=YOUR_SERVER_KEY
  -d to: /topics/all_users

## 4. Google Maps Integration
  Add API key to AndroidManifest.xml meta-data
  android:name com.google.android.geo.API_KEY`;

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code.trim());
    setCopied(true);
    toast.success("Code copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative rounded-xl overflow-hidden border border-border">
      <div className="flex items-center justify-between px-4 py-2 bg-muted/40 border-b border-border">
        <span className="text-xs text-muted-foreground font-mono">
          {language}
        </span>
        <Button
          size="sm"
          variant="ghost"
          onClick={handleCopy}
          className="h-6 px-2 text-xs"
          data-ocid="code.copy.secondary_button"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 mr-1" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 mr-1" />
              Copy
            </>
          )}
        </Button>
      </div>
      <pre
        className="overflow-auto p-4 text-xs bg-background/80 text-foreground font-mono"
        style={{ maxHeight: "500px" }}
      >
        <code>{code.trim()}</code>
      </pre>
    </div>
  );
}

function SetupGuide({ text }: { text: string }) {
  const lines = text.trim().split("\n");
  return (
    <div className="space-y-1 font-mono text-sm bg-card border border-border rounded-xl p-6 overflow-auto max-h-[500px]">
      {lines.map((line, i) => {
        const key = `guide-line-${i}`;
        if (line.startsWith("# ")) {
          return (
            <h2
              key={key}
              className="font-display font-bold text-xl text-cyan-400 mt-4 mb-2"
            >
              {line.slice(2)}
            </h2>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h3
              key={key}
              className="font-display font-semibold text-base text-foreground mt-4 mb-1"
            >
              {line.slice(3)}
            </h3>
          );
        }
        if (line.startsWith("### ")) {
          return (
            <h4
              key={key}
              className="font-medium text-muted-foreground mt-3 mb-1"
            >
              {line.slice(4)}
            </h4>
          );
        }
        if (line.trim().startsWith("  ")) {
          return (
            <div
              key={key}
              className="bg-muted/30 rounded px-3 py-0.5 text-cyan-300 text-xs"
            >
              {line.trim()}
            </div>
          );
        }
        if (line.trim() === "") return <div key={key} className="h-2" />;
        return (
          <p key={key} className="text-muted-foreground text-xs">
            {line}
          </p>
        );
      })}
    </div>
  );
}

export default function CodeReferenceTab() {
  return (
    <div className="space-y-6" data-ocid="code.section">
      <div>
        <h2 className="font-display font-bold text-2xl">Code Reference</h2>
        <p className="text-muted-foreground text-sm mt-0.5">
          Complete source code for Flask backend and Android apps
        </p>
      </div>

      <Tabs defaultValue="flask">
        <TabsList className="bg-muted/40 border border-border">
          <TabsTrigger value="flask" data-ocid="code.flask.tab">
            Flask Backend
          </TabsTrigger>
          <TabsTrigger value="android-user" data-ocid="code.android_user.tab">
            Android User App
          </TabsTrigger>
          <TabsTrigger value="android-admin" data-ocid="code.android_admin.tab">
            Android Admin App
          </TabsTrigger>
          <TabsTrigger value="setup" data-ocid="code.setup.tab">
            Setup Guide
          </TabsTrigger>
        </TabsList>
        <TabsContent value="flask" className="mt-4">
          <CodeBlock code={FLASK_CODE} language="python" />
        </TabsContent>
        <TabsContent value="android-user" className="mt-4">
          <CodeBlock code={ANDROID_USER_CODE} language="kotlin" />
        </TabsContent>
        <TabsContent value="android-admin" className="mt-4">
          <CodeBlock code={ANDROID_ADMIN_CODE} language="kotlin" />
        </TabsContent>
        <TabsContent value="setup" className="mt-4">
          <SetupGuide text={SETUP_GUIDE} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
