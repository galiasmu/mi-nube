import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { Cloud, Lock } from "lucide-react";
import toast from "react-hot-toast";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password) return;
    setLoading(true);
    try {
      await login(password);
      navigate("/");
    } catch (err) {
      toast.error(err.response?.data?.error || "Contraseña incorrecta");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh", display: "flex",
      alignItems: "center", justifyContent: "center",
      background: "var(--bg)",
    }}>
      <div style={{
        width: "100%", maxWidth: 360,
        background: "var(--bg-2)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-lg)",
        padding: "40px 36px",
      }}>
        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 14,
            background: "var(--accent)", display: "inline-flex",
            alignItems: "center", justifyContent: "center",
            marginBottom: 14,
          }}>
            <Cloud size={24} color="#fff" />
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 4 }}>Mi Nube</h1>
          <p style={{ color: "var(--text-2)", fontSize: 13 }}>Tu nube personal</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: "block", fontSize: 12, color: "var(--text-2)", marginBottom: 6 }}>
              Contraseña
            </label>
            <div style={{ position: "relative" }}>
              <Lock size={14} style={{
                position: "absolute", left: 12, top: "50%",
                transform: "translateY(-50%)", color: "var(--text-3)",
              }} />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                autoFocus
                style={{ width: "100%", paddingLeft: 34 }}
              />
            </div>
          </div>

          <button type="submit" disabled={loading || !password} style={{
            width: "100%", padding: "10px",
            background: loading || !password ? "var(--bg-3)" : "var(--accent)",
            color: loading || !password ? "var(--text-3)" : "#fff",
            borderRadius: "var(--radius)", fontWeight: 500,
            transition: "all 0.15s", cursor: loading || !password ? "not-allowed" : "pointer",
          }}>
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}
