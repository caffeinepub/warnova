import { Button } from "@/components/ui/button";
import { useNavigate } from "@tanstack/react-router";
import { BarChart2, MapPin, Navigation, Shield, Zap } from "lucide-react";
import { motion } from "motion/react";

const features = [
  {
    icon: Shield,
    title: "Anomaly Detection",
    description:
      "Isolation Forest AI model detects anomalous weather patterns in real-time before disasters strike.",
  },
  {
    icon: BarChart2,
    title: "SHAP Explainability",
    description:
      "Understand exactly which weather factors triggered an alert with SHAP feature importance values.",
  },
  {
    icon: MapPin,
    title: "GPS Tracking",
    description:
      "Multi-user real-time location tracking with proximity-based alert filtering.",
  },
  {
    icon: Navigation,
    title: "Evacuation Routes",
    description:
      "Instant Google Maps evacuation routes from your location to the nearest safe zone.",
  },
];

const stats = [
  { label: "Disaster Types", value: "5" },
  { label: "Auto-Scan Interval", value: "30s" },
  { label: "AI Explainability", value: "SHAP" },
  { label: "Notification Latency", value: "<1s" },
];

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img
            src="/assets/uploads/image-019d2c26-b3dc-709e-917b-d76c657b3033-1.png"
            alt="Warnova Logo"
            className="w-9 h-9 rounded-full object-cover"
          />
          <span className="font-display font-bold text-lg text-foreground">
            War<span className="text-orange-400">nova</span>
          </span>
        </div>
        <Button
          size="sm"
          onClick={() => navigate({ to: "/dashboard" })}
          className="bg-primary text-primary-foreground hover:opacity-90"
          data-ocid="nav.primary_button"
        >
          Launch Dashboard
        </Button>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="relative overflow-hidden px-6 py-24 md:py-36 text-center">
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse 80% 60% at 50% -20%, oklch(0.79 0.14 198 / 0.12) 0%, transparent 70%)",
            }}
          />
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="relative z-10 max-w-4xl mx-auto"
          >
            <div className="inline-flex items-center gap-2 bg-muted/60 border border-border rounded-full px-4 py-1.5 text-sm text-muted-foreground mb-6">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              Powered by Isolation Forest + SHAP
            </div>
            <div className="flex justify-center mb-6">
              <img
                src="/assets/uploads/image-019d2c26-b3dc-709e-917b-d76c657b3033-1.png"
                alt="Warnova"
                className="w-36 h-36 md:w-48 md:h-48 rounded-full object-cover shadow-2xl"
                style={{ boxShadow: "0 0 60px oklch(0.79 0.14 198 / 0.25)" }}
              />
            </div>
            <h1 className="font-display font-extrabold text-5xl md:text-7xl mb-6 leading-tight">
              <span className="text-white">War</span>
              <span className="text-orange-400">nova</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
              Real-time AI-powered disaster detection that monitors weather
              anomalies, explains predictions with SHAP values, tracks users via
              GPS, and delivers instant evacuation routes.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                size="lg"
                onClick={() => navigate({ to: "/dashboard" })}
                className="bg-primary text-primary-foreground px-8 font-semibold neon-border-cyan hover:opacity-90"
                data-ocid="hero.primary_button"
              >
                <Shield className="w-4 h-4 mr-2" />
                Launch Dashboard
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => navigate({ to: "/dashboard" })}
                className="border-border text-foreground hover:bg-muted/50"
                data-ocid="hero.secondary_button"
              >
                View Source Code
              </Button>
            </div>
          </motion.div>
        </section>

        {/* Stats strip */}
        <section className="border-y border-border/50 bg-muted/20">
          <div className="max-w-5xl mx-auto px-6 py-8 grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 + 0.3, duration: 0.5 }}
                className="text-center"
              >
                <div className="font-display font-bold text-3xl text-cyan-400 mb-1">
                  {stat.value}
                </div>
                <div className="text-sm text-muted-foreground">
                  {stat.label}
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Feature cards */}
        <section className="max-w-5xl mx-auto px-6 py-24">
          <h2 className="font-display font-bold text-3xl text-center mb-3">
            Built for Rapid Response
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-xl mx-auto">
            Every feature engineered to reduce reaction time from anomaly
            detection to safe evacuation.
          </p>
          <div className="grid sm:grid-cols-2 gap-6">
            {features.map((feature, i) => {
              const Icon = feature.icon;
              return (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.12 + 0.2, duration: 0.55 }}
                  className="bg-card border border-border rounded-xl p-6 card-glow hover:border-cyan-400/40 transition-colors"
                >
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5 text-cyan-400" />
                  </div>
                  <h3 className="font-display font-semibold text-lg mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {feature.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/50 px-6 py-6 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()}. Built with ❤️ using{" "}
        <a
          href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-cyan-400 hover:underline"
        >
          caffeine.ai
        </a>
      </footer>
    </div>
  );
}
