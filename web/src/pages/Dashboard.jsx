import { useEffect, useState } from "react";
import { HardDrive, Image, FolderOpen, Activity, ArrowRight } from "lucide-react";
import { getStats, getActivity } from "../api/client";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function StatCard({ icon: Icon, label, value, sub, color = "var(--accent)" }) {
  return (
    <div style={{
      background: "var(--bg-2)", border: "1px solid var(--border)",
      borderRadius: "var(--radius-lg)", padding: "20px 22px",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <div style={{
          width: 34, height: 34, borderRadius: 8,
          background: `${color}22`, display: "flex",
          alignItems: "center", justifyContent: "center",
        }}>
          <Icon size={16} color={color} />
        </div>
        <span style={{ fontSize: 12, color: "var(--text-2)" }}>{label}</span>
      </div>
      <div style={{ fontSize: 26, fontWeight: 600, marginBottom: 2 }}>{value}</div>
      {sub && <div style={{ fontSize: 12, color: "var(--text-3)" }}>{sub}</div>}
    </div>
  );
}

function DiskBar({ usedPercent }) {
  const color = usedPercent > 85 ? "var(--danger)" : usedPercent > 65 ? "var(--warning)" : "var(--accent)";
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 12, color: "var(--text-2)" }}>
        <span>Espacio en disco</span>
        <span style={{ color }}>{usedPercent}% usado</span>
      </div>
      <div style={{ height: 6, background: "var(--bg-3)", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${usedPercent}%`, background: color, borderRadius: 3, transition: "width 0.6s ease" }} />
      </div>
    </div>
  );
}

function ActivityItem({ item }) {
  const isPhoto = item.type === "photo";
  const date = new Date(item.modifiedAt);
  const timeAgo = formatTimeAgo(date);

  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 12,
      padding: "10px 0", borderBottom: "1px solid var(--border)",
    }}>
      <div style={{
        width: 32, height: 32, borderRadius: 8, flexShrink: 0,
        background: isPhoto ? "rgba(34,197,94,0.1)" : "rgba(108,99,255,0.1)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {isPhoto
          ? <Image size={14} color="var(--success)" />
          : <FolderOpen size={14} color="var(--accent)" />
        }
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {item.name}
        </div>
        <div style={{ fontSize: 11, color: "var(--text-3)" }}>
          {item.size.display} · {timeAgo}
        </div>
      </div>
    </div>
  );
}

function formatTimeAgo(date) {
  const diff = (Date.now() - date) / 1000;
  if (diff < 60) return "hace un momento";
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  return `hace ${Math.floor(diff / 86400)} días`;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getStats(), getActivity(8)])
      .then(([s, a]) => { setStats(s); setActivity(a); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ padding: "40px 32px", color: "var(--text-2)" }}>Cargando...</div>
  );

  return (
    <div style={{ padding: "32px", maxWidth: 900 }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 4 }}>
          Bienvenido 👋
        </h1>
        <p style={{ color: "var(--text-2)", fontSize: 14 }}>
          {user?.deviceName || "Mi Nube"} — todo en orden
        </p>
      </div>

      {/* Stats grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 28 }}>
        <StatCard
          icon={HardDrive}
          label="Espacio usado"
          value={stats?.used?.display || "—"}
          sub={stats?.disk ? `de ${stats.disk.total.display} total` : null}
          color="var(--accent)"
        />
        <StatCard
          icon={Image}
          label="Fotos"
          value={stats?.photos?.count ?? "—"}
          sub={stats?.photos?.size?.display}
          color="var(--success)"
        />
        <StatCard
          icon={FolderOpen}
          label="Archivos"
          value={stats?.files?.count ?? "—"}
          sub={stats?.files?.size?.display}
          color="var(--warning)"
        />
      </div>

      {/* Disk bar */}
      {stats?.disk && (
        <div style={{
          background: "var(--bg-2)", border: "1px solid var(--border)",
          borderRadius: "var(--radius-lg)", padding: "20px 22px", marginBottom: 28,
        }}>
          <DiskBar usedPercent={stats.disk.usedPercent} />
          <div style={{ display: "flex", gap: 24, marginTop: 12, fontSize: 12, color: "var(--text-3)" }}>
            <span>Usado: {stats.disk.used.display}</span>
            <span>Libre: {stats.disk.available.display}</span>
            <span>Total: {stats.disk.total.display}</span>
          </div>
        </div>
      )}

      {/* Actividad reciente */}
      <div style={{
        background: "var(--bg-2)", border: "1px solid var(--border)",
        borderRadius: "var(--radius-lg)", padding: "20px 22px",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Activity size={15} color="var(--text-2)" />
            <span style={{ fontWeight: 500 }}>Actividad reciente</span>
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            <Link to="/files" style={{ fontSize: 12, color: "var(--accent)", display: "flex", alignItems: "center", gap: 4 }}>
              Archivos <ArrowRight size={12} />
            </Link>
            <Link to="/photos" style={{ fontSize: 12, color: "var(--accent)", display: "flex", alignItems: "center", gap: 4 }}>
              Fotos <ArrowRight size={12} />
            </Link>
          </div>
        </div>

        {activity.length === 0
          ? <p style={{ color: "var(--text-3)", fontSize: 13, textAlign: "center", padding: "20px 0" }}>No hay actividad todavía</p>
          : activity.map((item, i) => <ActivityItem key={i} item={item} />)
        }
      </div>
    </div>
  );
}
