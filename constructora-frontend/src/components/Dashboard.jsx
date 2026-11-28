import { useState, useEffect } from "react";
import { toast } from "sonner";
import ModalInventario from "./ModalInventario";
import ModalObra from "./ModalObra";
import ModalDetalles from "./ModalDetalles";
import PanelUsuarios from "./PanelUsuarios";
import GraficosDashboard from "./GraficosDashboard";
import "./Dashboard.css";

export default function Dashboard({ usuario, onLogout }) {
  const [vistaActiva, setVistaActiva] = useState("obras");
  const [obras, setObras] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [mostrarModal, setMostrarModal] = useState(false);
  const [obraInventario, setObraInventario] = useState(null);
  const [obraDetalle, setObraDetalle] = useState(null);
  const [rolUsuario, setRolUsuario] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const payloadBase64 = token.split(".")[1];
        const datosUsuario = JSON.parse(atob(payloadBase64));
        setRolUsuario(datosUsuario.rol);
      } catch (error) {
        console.error("Error al leer el token:", error);
      }
    }
    cargarObras();
  }, []);

  const cargarObras = async () => {
    const token = localStorage.getItem("token");
    try {
      const respuesta = await fetch("http://localhost:3000/obras", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (respuesta.status === 401 || respuesta.status === 403) {
        toast.error(
          "Tu sesión ha expirado por seguridad. Por favor, vuelve a ingresar.",
        );
        onLogout();
        return;
      }

      if (respuesta.ok) {
        const datos = await respuesta.json();
        setObras(datos);
      }
    } catch (error) {
      console.error("Error cargando obras:", error);
      toast.error("No se pudieron cargar las obras.");
    }
  };

  const obrasFiltradas = obras.filter((obra) => {
    const textoBuscado = busqueda.toLowerCase();
    const coincideBusqueda =
      obra.nombre.toLowerCase().includes(textoBuscado) ||
      obra.direccion.toLowerCase().includes(textoBuscado);

    const estadoObra = obra.estado || "Planificación";
    const coincideEstado =
      filtroEstado === "Todos" || estadoObra === filtroEstado;

    return coincideBusqueda && coincideEstado;
  });
  const eliminarObra = async (obra) => {
    const confirmar = window.confirm(
      `¿Seguro que querés eliminar la obra "${obra.nombre}"? Se borrará también su inventario y movimientos.`,
    );
    if (!confirmar) return;

    const token = localStorage.getItem("token");
    try {
      const resp = await fetch(`http://localhost:3000/obras/${obra.id_obra}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!resp.ok) {
        const datos = await resp.json().catch(() => ({}));
        throw new Error(datos.error || "No se pudo eliminar la obra");
      }

      toast.success(`Obra "${obra.nombre}" eliminada`);
      cargarObras(); // o el nombre de tu función que recarga las obras y métricas
    } catch (err) {
      toast.error(err.message);
    }
  };
  return (
    <div className="dashboard-container">
      <header className="topbar">
        <h2 style={{ fontSize: "1.25rem", margin: 0, color: "#1e293b" }}>
          🚧 ConstructoraApp
        </h2>

        <div className="menu-navegacion">
          <button
            onClick={() => setVistaActiva("obras")}
            className="btn-secondary"
          >
            Ver Obras
          </button>

          {rolUsuario === 1 && (
            <button
              onClick={() => setVistaActiva("usuarios")}
              className="btn-secondary"
            >
              Gestionar Usuarios
            </button>
          )}

          <button onClick={onLogout} className="btn-logout">
            Cerrar sesión
          </button>
        </div>
      </header>

      <main className="content">
        {vistaActiva === "obras" ? (
          <>
            <div className="stats-container">
              <div className="stat-card" style={{ borderLeftColor: "#3b82f6" }}>
                <div className="stat-label">Total Proyectos</div>
                <p className="stat-value">{obras.length}</p>
              </div>
              <div className="stat-card" style={{ borderLeftColor: "#ef4444" }}>
                <div className="stat-label">Pausadas</div>
                <p className="stat-value">
                  {obras.filter((o) => o.estado === "Pausada").length}
                </p>
              </div>
              <div className="stat-card" style={{ borderLeftColor: "#f59e0b" }}>
                <div className="stat-label">En Planificación</div>
                <p className="stat-value">
                  {
                    obras.filter(
                      (o) => o.estado === "Planificación" || !o.estado,
                    ).length
                  }
                </p>
              </div>
              <div className="stat-card" style={{ borderLeftColor: "#10b981" }}>
                <div className="stat-label">En Ejecución</div>
                <p className="stat-value">
                  {obras.filter((o) => o.estado === "En Ejecución").length}
                </p>
              </div>
            </div>

            <GraficosDashboard refreshTrigger={obras} />

            <div className="header-section">
              <h1 style={{ color: "#0f172a", fontSize: "1.85rem", margin: 0 }}>
                Tus Obras
              </h1>
              {rolUsuario === 1 && (
                <button
                  onClick={() => setMostrarModal(true)}
                  className="btn-primary"
                >
                  + Nueva Obra
                </button>
              )}
            </div>

            <div className="filtros-container">
              <input
                type="text"
                placeholder="Buscar por nombre o dirección..."
                className="search-input"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {[
                  "Todos",
                  "Planificación",
                  "En Ejecución",
                  "Pausada",
                  "Finalizada",
                ].map((estado) => (
                  <button
                    key={estado}
                    className={`btn-filter ${filtroEstado === estado ? "active" : ""}`}
                    onClick={() => setFiltroEstado(estado)}
                  >
                    {estado}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-obras">
              {obrasFiltradas.length > 0 ? (
                obrasFiltradas.map((obra) => (
                  <div key={obra.id_obra} className="card-obra">
                    <div className="badge">
                      {obra.estado || "Planificación"}
                    </div>
                    <h3 style={{ margin: "10px 0 5px 0", color: "#1e293b" }}>
                      {obra.nombre}
                    </h3>
                    <p
                      style={{
                        color: "#64748b",
                        fontSize: "0.9rem",
                        marginBottom: "20px",
                      }}
                    >
                      📍 {obra.direccion}
                    </p>

                    <div
                      style={{
                        display: "flex",
                        gap: "10px",
                        marginTop: "auto",
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        onClick={() => setObraDetalle(obra)}
                        className="btn-secondary"
                      >
                        Ver detalles
                      </button>
                      <button
                        onClick={() => setObraInventario(obra)}
                        className="btn-outline"
                      >
                        Inventario
                      </button>
                      {rolUsuario === 1 && (
                        <button
                          onClick={() => eliminarObra(obra)}
                          style={{
                            backgroundColor: "#fef2f2",
                            color: "#ef4444",
                            border: "1px solid #fecaca",
                            padding: "10px 14px",
                            borderRadius: "8px",
                            cursor: "pointer",
                            fontWeight: 600,
                            fontSize: "0.85rem",
                          }}
                        >
                          🗑️ Eliminar
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p
                  style={{
                    color: "#64748b",
                    gridColumn: "1 / -1",
                    textAlign: "center",
                    padding: "40px",
                  }}
                >
                  No se encontraron obras que coincidan con la búsqueda.
                </p>
              )}
            </div>

            {mostrarModal && (
              <ModalObra
                onClose={() => setMostrarModal(false)}
                onObraCreada={cargarObras}
              />
            )}
            {obraInventario && (
              <ModalInventario
                obra={obraInventario}
                onClose={() => {
                  setObraInventario(null);
                  cargarObras();
                }}
              />
            )}
            {obraDetalle && (
              <ModalDetalles
                obra={obraDetalle}
                onClose={() => setObraDetalle(null)}
                onObraActualizada={cargarObras}
              />
            )}
          </>
        ) : (
          <PanelUsuarios />
        )}
      </main>
    </div>
  );
}
