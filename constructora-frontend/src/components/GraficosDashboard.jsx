import { useState, useEffect } from "react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

const COLORES_ESTADO = {
  "En Ejecución": "#10b981",
  Planificación: "#f59e0b",
  Pausada: "#ef4444",
  Finalizada: "#3b82f6",
};

// Calcula el porcentaje de avance (0% a 100%) según estado y fechas
const calcularProgreso = (obra) => {
  if (obra.estado === "Finalizada") return 100;
  if (obra.estado === "Planificación" || !obra.estado) return 10;

  if (obra.fecha_inicio && obra.fecha_fin_estimada) {
    const inicio = new Date(obra.fecha_inicio).getTime();
    const fin = new Date(obra.fecha_fin_estimada).getTime();
    const hoy = Date.now();
    if (fin > inicio) {
      const pct = Math.round(((hoy - inicio) / (fin - inicio)) * 100);
      return Math.max(5, Math.min(95, pct));
    }
  }
  return obra.estado === "Pausada" ? 40 : 50;
};

export default function GraficosDashboard({ refreshTrigger }) {
  const [obrasPorEstado, setObrasPorEstado] = useState([]);
  const [stockMateriales, setStockMateriales] = useState([]);
  const [movimientosPorObra, setMovimientosPorObra] = useState([]);
  const [avanceObras, setAvanceObras] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const cargarMetricas = async () => {
      const token = localStorage.getItem("token");
      try {
        const res = await fetch("http://localhost:3000/reportes/metricas", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = await res.json();
          setObrasPorEstado(
            (data.obrasPorEstado || []).map((i) => ({
              ...i,
              value: Number(i.value),
            })),
          );
          setStockMateriales(
            (data.stockMateriales || []).map((i) => ({
              ...i,
              stock_actual: Number(i.stock_actual),
              stock_minimo: Number(i.stock_minimo),
            })),
          );
          setMovimientosPorObra(
            (data.movimientosPorObra || []).map((i) => ({
              ...i,
              ingresos: Number(i.ingresos),
              egresos: Number(i.egresos),
            })),
          );
          setAvanceObras(data.avanceObras || []);
        }
      } catch (error) {
        console.error("Error cargando métricas:", error);
      } finally {
        setCargando(false);
      }
    };

    cargarMetricas();
  }, [refreshTrigger]);

  if (cargando) return null;

  const totalObras = obrasPorEstado.reduce((acc, item) => acc + item.value, 0);
  const materialesCriticos = stockMateriales.filter(
    (m) => m.stock_actual < m.stock_minimo,
  );

  const cardStyle = {
    backgroundColor: "#ffffff",
    padding: "24px",
    borderRadius: "16px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
  };

  return (
    <div style={{ marginBottom: "40px" }}>
      {/* ALERTA KPI DE STOCK CRÍTICO */}
      {materialesCriticos.length > 0 && (
        <div
          style={{
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            borderLeft: "5px solid #ef4444",
            borderRadius: "12px",
            padding: "16px 20px",
            marginBottom: "24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div>
            <strong style={{ color: "#991b1b", fontSize: "1rem" }}>
              ⚠️ {materialesCriticos.length} material(es) por debajo del stock
              mínimo
            </strong>
            <p
              style={{
                margin: "4px 0 0 0",
                color: "#b91c1c",
                fontSize: "0.88rem",
              }}
            >
              Requieren reposición:{" "}
              {materialesCriticos
                .map(
                  (m) =>
                    `${m.name} (${m.stock_actual}/${m.stock_minimo} ${m.unidad_medida})`,
                )
                .join(" · ")}
            </p>
          </div>
        </div>
      )}

      {/* FILA 1: DONA DE ESTADOS + BARRAS HORIZONTALES DE STOCK */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
          gap: "24px",
          marginBottom: "24px",
        }}
      >
        {/* 1. DONA: Estado de Obras con total en el centro */}
        <div style={cardStyle}>
          <h3
            style={{
              margin: "0 0 16px 0",
              color: "#1e293b",
              fontSize: "1.05rem",
            }}
          >
            Estado de las Obras (%)
          </h3>
          {totalObras > 0 ? (
            <div style={{ width: "100%", height: 270, position: "relative" }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={obrasPorEstado}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={92}
                    paddingAngle={4}
                  >
                    {obrasPorEstado.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={COLORES_ESTADO[entry.name] || "#64748b"}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [
                      `${value} obra(s) (${Math.round((value / totalObras) * 100)}%)`,
                      "Cantidad",
                    ]}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
              {/* Total en el centro de la dona */}
              <div
                style={{
                  position: "absolute",
                  top: "44%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  textAlign: "center",
                  pointerEvents: "none",
                }}
              >
                <div
                  style={{
                    fontSize: "1.6rem",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  {totalObras}
                </div>
                <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                  Obras
                </div>
              </div>
            </div>
          ) : (
            <p
              style={{
                color: "#64748b",
                textAlign: "center",
                padding: "60px 0",
              }}
            >
              Sin obras registradas.
            </p>
          )}
        </div>

        {/* 2. BARRAS HORIZONTALES: Stock Actual vs Stock Mínimo */}
        <div style={cardStyle}>
          <h3
            style={{
              margin: "0 0 16px 0",
              color: "#1e293b",
              fontSize: "1.05rem",
            }}
          >
            Stock de Materiales vs. Mínimo de Alerta
          </h3>
          {stockMateriales.length > 0 ? (
            <div style={{ width: "100%", height: 270 }}>
              <ResponsiveContainer>
                <BarChart
                  data={stockMateriales}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fontSize: 12, fill: "#334155" }}
                  />
                  <Tooltip />
                  <Legend />
                  <Bar
                    dataKey="stock_actual"
                    name="Stock Actual"
                    fill="#2563eb"
                    radius={[0, 6, 6, 0]}
                  />
                  <Bar
                    dataKey="stock_minimo"
                    name="Stock Mínimo"
                    fill="#f59e0b"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p
              style={{
                color: "#64748b",
                textAlign: "center",
                padding: "60px 0",
              }}
            >
              Sin materiales cargados.
            </p>
          )}
        </div>
      </div>

      {/* FILA 2: BARRAS DE PROGRESO + MOVIMIENTOS INGRESO/EGRESO */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
          gap: "24px",
        }}
      >
        {/* 3. BARRAS DE PROGRESO: Avance por Obra */}
        <div style={cardStyle}>
          <h3
            style={{
              margin: "0 0 16px 0",
              color: "#1e293b",
              fontSize: "1.05rem",
            }}
          >
            Avance Estimado por Obra
          </h3>
          {avanceObras.length > 0 ? (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "14px" }}
            >
              {avanceObras.map((obra) => {
                const pct = calcularProgreso(obra);
                const color = COLORES_ESTADO[obra.estado] || "#3b82f6";
                return (
                  <div key={obra.id_obra}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.85rem",
                        marginBottom: "6px",
                      }}
                    >
                      <span style={{ fontWeight: 600, color: "#1e293b" }}>
                        {obra.nombre}
                      </span>
                      <span style={{ color: "#64748b", fontWeight: 600 }}>
                        {pct}%
                      </span>
                    </div>
                    <div
                      style={{
                        width: "100%",
                        height: "10px",
                        backgroundColor: "#e2e8f0",
                        borderRadius: "999px",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: "100%",
                          backgroundColor: color,
                          borderRadius: "999px",
                          transition: "width 0.4s ease",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p
              style={{
                color: "#64748b",
                textAlign: "center",
                padding: "40px 0",
              }}
            >
              Sin obras para mostrar avance.
            </p>
          )}
        </div>

        {/* 4. BARRAS AGRUPADAS: Movimientos (Ingresos vs Egresos) */}
        <div style={cardStyle}>
          <h3
            style={{
              margin: "0 0 16px 0",
              color: "#1e293b",
              fontSize: "1.05rem",
            }}
          >
            Movimientos de Materiales por Obra
          </h3>
          {movimientosPorObra.length > 0 ? (
            <div style={{ width: "100%", height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={movimientosPorObra}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="obra"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                  />
                  <YAxis tick={{ fontSize: 12, fill: "#64748b" }} />
                  <Tooltip />
                  <Legend />
                  <Bar
                    dataKey="ingresos"
                    name="Ingresos"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="egresos"
                    name="Egresos"
                    fill="#ef4444"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p
              style={{
                color: "#64748b",
                textAlign: "center",
                padding: "60px 0",
              }}
            >
              Todavía no hay movimientos registrados.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
