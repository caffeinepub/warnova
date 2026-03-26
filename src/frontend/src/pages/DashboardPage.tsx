import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useNavigate } from "@tanstack/react-router";
import {
  Activity,
  BellRing,
  ChevronRight,
  Code2,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import AlertsTab from "../components/dashboard/AlertsTab";
import CodeReferenceTab from "../components/dashboard/CodeReferenceTab";
import MonitorTab from "../components/dashboard/MonitorTab";
import OverviewTab from "../components/dashboard/OverviewTab";
import UsersTab from "../components/dashboard/UsersTab";
import { useActiveAlerts } from "../hooks/useQueries";

type TabId = "overview" | "monitor" | "alerts" | "users" | "code";

const navItems: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "monitor", label: "Monitor", icon: Activity },
  { id: "alerts", label: "Alerts", icon: BellRing },
  { id: "users", label: "Users", icon: Users },
  { id: "code", label: "Code Reference", icon: Code2 },
];

export default function DashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [adminMode, setAdminMode] = useState(false);
  const { data: activeAlerts } = useActiveAlerts();
  const alertCount = activeAlerts?.length ?? 0;

  const renderTab = () => {
    switch (activeTab) {
      case "overview":
        return <OverviewTab />;
      case "monitor":
        return <MonitorTab adminMode={adminMode} />;
      case "alerts":
        return <AlertsTab adminMode={adminMode} />;
      case "users":
        return <UsersTab />;
      case "code":
        return <CodeReferenceTab />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border/50 px-4 md:px-6 py-3 flex items-center gap-3 sticky top-0 z-30 bg-background/95 backdrop-blur">
        <button
          type="button"
          className="md:hidden p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground"
          onClick={() => setSidebarOpen((v) => !v)}
          data-ocid="nav.toggle"
        >
          {sidebarOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Menu className="w-5 h-5" />
          )}
        </button>
        <button
          type="button"
          onClick={() => navigate({ to: "/" })}
          className="flex items-center gap-2 hover:opacity-80 transition-opacity"
          data-ocid="nav.link"
        >
          <img
            src="/assets/uploads/image-019d2c26-b3dc-709e-917b-d76c657b3033-1.png"
            alt="Warnova"
            className="w-7 h-7 rounded-full object-cover"
          />
          <span className="font-display font-bold text-base">
            War<span className="text-orange-400">nova</span>
          </span>
        </button>
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
        <span className="font-medium text-sm capitalize">{activeTab}</span>
        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Switch
              id="admin-mode"
              checked={adminMode}
              onCheckedChange={setAdminMode}
              data-ocid="admin.switch"
            />
            <Label
              htmlFor="admin-mode"
              className="text-xs text-muted-foreground flex items-center gap-1"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </Label>
          </div>
          {alertCount > 0 && (
            <Badge
              className="bg-destructive text-destructive-foreground animate-pulse"
              data-ocid="alerts.badge"
            >
              {alertCount} Alert{alertCount !== 1 ? "s" : ""}
            </Badge>
          )}
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside
          className={`
            fixed md:static inset-y-0 left-0 z-20 flex flex-col
            w-56 bg-sidebar border-r border-border
            transform transition-transform duration-200 ease-in-out
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0
            top-[49px] md:top-0
          `}
        >
          <nav className="flex-1 p-3 pt-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`
                    w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium
                    transition-colors group
                    ${
                      isActive
                        ? "bg-primary/10 text-cyan-400 border border-primary/20"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                    }
                  `}
                  data-ocid={`nav.${item.id}.tab`}
                >
                  <Icon
                    className={`w-4 h-4 ${isActive ? "text-cyan-400" : ""}`}
                  />
                  {item.label}
                  {item.id === "alerts" && alertCount > 0 && (
                    <Badge className="ml-auto h-4 px-1.5 text-xs bg-destructive text-destructive-foreground">
                      {alertCount}
                    </Badge>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="p-3 border-t border-border">
            <p className="text-xs text-muted-foreground text-center">
              Warnova v1.0
            </p>
          </div>
        </aside>

        {sidebarOpen && (
          <div
            className="fixed inset-0 z-10 bg-black/60 md:hidden"
            onClick={() => setSidebarOpen(false)}
            onKeyDown={(e) => e.key === "Escape" && setSidebarOpen(false)}
            role="presentation"
          />
        )}

        <main className="flex-1 overflow-auto p-4 md:p-6">{renderTab()}</main>
      </div>
    </div>
  );
}
