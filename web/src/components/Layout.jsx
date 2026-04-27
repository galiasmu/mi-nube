import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, FolderOpen, Image, LogOut, Cloud } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

const nav = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard", end: true },
  { to: "/files", icon: FolderOpen, label: "Archivos" },
  { to: "/photos", icon: Image, label: "Fotos" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.success("Sesión cerrada");
    navigate("/login");
  };

  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      {/* Sidebar */}
      <aside style={{
        width: "var(--sidebar-w)",
        background: "var(--bg-2)",
        borderRight: "1px solid var(--border)",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        padding: "0",
      }}>
        {/* Logo */}
        <div style={{ padding: "20px 20px 16px", borderBottom: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8,
              background: "var(--accent)", display: "flex",
              alignItems: "center", justifyContent: "center",
            }}>
              <Cloud size={16} color="#fff" />
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{user?.deviceName || "Mi Nube"}</div>
              <div style={{ fontSize: 11, color: "var(--text-3)" }}>Personal Cloud</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "12px 10px" }}>
          {nav.map(({ to, icon: Icon, label, end }) => (
            <NavLink key={to} to={to} end={end} style={({ isActive }) => ({
              display: "flex", alignItems: "center", gap: 10,
              padding: "9px 12px", borderRadius: "var(--radius)",
              color: isActive ? "var(--text)" : "var(--text-2)",
              background: isActive ? "var(--bg-3)" : "transparent",
              marginBottom: 2, transition: "all 0.15s",
              fontWeight: isActive ? 500 : 400,
            })}>
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Logout */}
        <div style={{ padding: "12px 10px", borderTop: "1px solid var(--border)" }}>
          <button onClick={handleLogout} style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "9px 12px", borderRadius: "var(--radius)",
            color: "var(--text-3)", background: "transparent",
            width: "100%", transition: "all 0.15s",
          }}
            onMouseEnter={e => { e.currentTarget.style.color = "var(--danger)"; e.currentTarget.style.background = "rgba(239,68,68,0.08)"; }}
            onMouseLeave={e => { e.currentTarget.style.color = "var(--text-3)"; e.currentTarget.style.background = "transparent"; }}
          >
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main style={{ flex: 1, overflow: "auto", background: "var(--bg)" }}>
        <Outlet />
      </main>
    </div>
  );
}
