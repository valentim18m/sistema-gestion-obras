import { useState, useEffect } from "react";
import { toast } from "sonner";

export default function PanelUsuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);

  const token = localStorage.getItem("token");

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const cargarUsuarios = async () => {
    try {
      const respuesta = await fetch("http://localhost:3000/usuarios", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!respuesta.ok)
        throw new Error("No se pudo cargar la lista de usuarios");
      const data = await respuesta.json();
      setUsuarios(data);
    } catch (error) {
      console.error("Error cargando usuarios:", error);
      toast.error("Error al cargar la lista de usuarios.");
    } finally {
      setCargando(false);
    }
  };

  const descargarReporte = async () => {
    try {
      const respuesta = await fetch(
        "http://localhost:3000/reportes/auditoria",
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (respuesta.ok) {
        const blob = await respuesta.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "Auditoria_Constructora.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        toast.success("Reporte de auditoría descargado.");
      } else {
        toast.error("Error al descargar el reporte.");
      }
    } catch (error) {
      console.error("Error en la descarga:", error);
      toast.error("Error de conexión al descargar el reporte.");
    }
  };

  const cambiarRol = async (idUsuario, nuevoRol) => {
    const confirmacion = window.confirm(
      "¿Estás seguro de cambiar el rol de este usuario?",
    );
    if (!confirmacion) return;

    try {
      const respuesta = await fetch(
        `http://localhost:3000/usuarios/${idUsuario}/rol`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ id_rol: nuevoRol }),
        },
      );

      if (respuesta.ok) {
        toast.success("Permisos actualizados correctamente.");
        cargarUsuarios();
      } else {
        toast.error("Hubo un error al actualizar los permisos.");
      }
    } catch (error) {
      console.error("Error cambiando rol:", error);
      toast.error("Error de conexión al cambiar el rol.");
    }
  };

  if (cargando) return <p>Cargando lista de usuarios...</p>;

  return (
    <div className="panel-usuarios">
      <h2>Gestión de Accesos</h2>
      <p>Administra los niveles de permiso de tu equipo.</p>

      <button
        onClick={descargarReporte}
        style={{
          background: "#10b981",
          color: "white",
          padding: "10px 15px",
          border: "none",
          borderRadius: "8px",
          cursor: "pointer",
          fontWeight: "bold",
          marginBottom: "20px",
        }}
      >
        📥 Descargar Reporte de Auditoría (CSV)
      </button>

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            textAlign: "left",
            marginTop: "10px",
            borderCollapse: "collapse",
          }}
        >
          <thead>
            <tr style={{ borderBottom: "2px solid #ccc" }}>
              <th style={{ padding: "10px 8px" }}>Nombre Completo</th>
              <th style={{ padding: "10px 8px" }}>Email</th>
              <th style={{ padding: "10px 8px" }}>Rol Actual</th>
              <th style={{ padding: "10px 8px" }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {usuarios.map((user) => (
              <tr
                key={user.id_usuario}
                style={{ borderBottom: "1px solid #eee" }}
              >
                <td style={{ padding: "10px 8px" }}>{user.nombre_completo}</td>
                <td style={{ padding: "10px 8px" }}>{user.email}</td>
                <td style={{ padding: "10px 8px" }}>
                  <span
                    style={{
                      fontWeight: "bold",
                      color: user.id_rol === 1 ? "#2563eb" : "#64748b",
                    }}
                  >
                    {user.id_rol === 1 ? "Administrador" : "Estándar"}
                  </span>
                </td>
                <td style={{ padding: "10px 8px" }}>
                  {user.id_rol === 1 ? (
                    <button onClick={() => cambiarRol(user.id_usuario, 2)}>
                      Quitar Admin
                    </button>
                  ) : (
                    <button onClick={() => cambiarRol(user.id_usuario, 1)}>
                      Hacer Admin
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
