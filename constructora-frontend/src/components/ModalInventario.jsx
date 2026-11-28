import { useState, useEffect } from "react";
import { toast } from "sonner";

export default function ModalInventario({ obra, onClose }) {
  const [inventario, setInventario] = useState([]);
  const [catalogo, setCatalogo] = useState([]);
  const [form, setForm] = useState({
    id_material: "",
    cantidad: "",
    tipo: "INGRESO",
  });
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (!obra || !obra.id_obra) {
      toast.error("No se recibió una obra válida.");
      setCargando(false);
      return;
    }
    cargarDatos();
  }, [obra]);

  const cargarDatos = async () => {
    const token = localStorage.getItem("token");
    try {
      const respInventario = await fetch(
        `http://localhost:3000/obras/${obra.id_obra}/inventario`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const respCatalogo = await fetch(`http://localhost:3000/materiales`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!respInventario.ok) throw new Error("Error al cargar el inventario");
      if (!respCatalogo.ok) throw new Error("Error al cargar el catálogo");

      const datosInventario = await respInventario.json();
      const datosCatalogo = await respCatalogo.json();

      setInventario(Array.isArray(datosInventario) ? datosInventario : []);
      setCatalogo(Array.isArray(datosCatalogo) ? datosCatalogo : []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCargando(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.id_material || !form.cantidad) {
      toast.warning("Seleccioná un material e ingresá la cantidad.");
      return;
    }

    const cantidadNum = parseFloat(form.cantidad);

    // Si es EGRESO, validamos que haya stock suficiente en la obra
    if (form.tipo === "EGRESO") {
      const itemActual = inventario.find(
        (i) => i.id_material === parseInt(form.id_material),
      );
      const disponible = itemActual
        ? parseFloat(itemActual.cantidad_disponible)
        : 0;

      if (cantidadNum > disponible) {
        toast.error(
          `Stock insuficiente. Solo hay ${disponible} disponibles en esta obra.`,
        );
        return;
      }
    }

    // Enviamos positivo si es INGRESO, negativo si es EGRESO
    const cantidadFinal =
      form.tipo === "EGRESO" ? -Math.abs(cantidadNum) : Math.abs(cantidadNum);

    const token = localStorage.getItem("token");
    try {
      const respuesta = await fetch(
        `http://localhost:3000/obras/${obra.id_obra}/inventario`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            id_material: parseInt(form.id_material),
            cantidad: cantidadFinal,
          }),
        },
      );

      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}));
        throw new Error(datos.error || "Error al registrar el movimiento");
      }

      toast.success(
        form.tipo === "EGRESO"
          ? "Egreso registrado correctamente"
          : "Ingreso registrado en el inventario",
      );
      setForm({ id_material: "", cantidad: "", tipo: "INGRESO" });
      cargarDatos();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const eliminarMaterial = async (id_material) => {
    if (
      !window.confirm(
        "¿Estás seguro de que deseas quitar este material de la obra?",
      )
    )
      return;

    const token = localStorage.getItem("token");
    try {
      const respuesta = await fetch(
        `http://localhost:3000/obras/${obra.id_obra}/inventario/${id_material}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!respuesta.ok) throw new Error("Error al eliminar el material");

      toast.success("Material quitado de la obra");
      cargarDatos();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div style={styles.modalOverlay}>
      <div style={styles.modalContent}>
        <h2>Inventario: {obra?.nombre || "Obra"}</h2>

        <form onSubmit={handleSubmit} style={styles.formContainer}>
          <select
            value={form.tipo}
            onChange={(e) => setForm({ ...form, tipo: e.target.value })}
            style={{ ...styles.input, flex: "0 0 120px", fontWeight: "bold" }}
          >
            <option value="INGRESO">➕ Ingreso</option>
            <option value="EGRESO">➖ Egreso</option>
          </select>

          <select
            value={form.id_material}
            onChange={(e) => setForm({ ...form, id_material: e.target.value })}
            style={styles.input}
            required
          >
            <option value="">Seleccionar Material...</option>
            {catalogo.map((mat) => (
              <option key={mat.id_material} value={mat.id_material}>
                {mat.nombre} ({mat.unidad_medida})
              </option>
            ))}
          </select>

          <input
            type="number"
            placeholder="Cant."
            value={form.cantidad}
            onChange={(e) => setForm({ ...form, cantidad: e.target.value })}
            style={{ ...styles.input, flex: "0 0 85px" }}
            min="0.1"
            step="0.1"
            required
          />

          <button
            type="submit"
            style={{
              ...styles.btnAgregar,
              backgroundColor: form.tipo === "EGRESO" ? "#ef4444" : "#2563eb",
            }}
          >
            {form.tipo === "EGRESO" ? "Retirar" : "Añadir"}
          </button>
        </form>

        {cargando ? (
          <p>Cargando materiales...</p>
        ) : (
          <div style={styles.tableContainer}>
            <table style={styles.tabla}>
              <thead>
                <tr>
                  <th style={styles.th}>Material</th>
                  <th style={styles.th}>Cantidad</th>
                  <th style={styles.th}>Unidad</th>
                  <th style={{ ...styles.th, textAlign: "center" }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {inventario.length > 0 ? (
                  inventario.map((item) => (
                    <tr key={item.id_inventario}>
                      <td style={styles.td}>{item.nombre}</td>
                      <td style={styles.td}>{item.cantidad_disponible}</td>
                      <td style={styles.td}>{item.unidad_medida}</td>
                      <td style={{ ...styles.td, textAlign: "center" }}>
                        <button
                          onClick={() => eliminarMaterial(item.id_material)}
                          style={styles.btnEliminar}
                          title="Quitar de la obra"
                        >
                          ❌
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan="4"
                      style={{ textAlign: "center", padding: "15px" }}
                    >
                      Sin materiales registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <button onClick={onClose} style={styles.btnCerrar}>
          Cerrar
        </button>
      </div>
    </div>
  );
}

const styles = {
  modalOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },
  modalContent: {
    backgroundColor: "white",
    padding: "20px",
    borderRadius: "10px",
    width: "90%",
    maxWidth: "560px",
    boxShadow: "0 5px 15px rgba(0,0,0,0.3)",
    maxHeight: "90vh",
    display: "flex",
    flexDirection: "column",
  },
  formContainer: {
    display: "flex",
    gap: "10px",
    marginBottom: "20px",
    flexWrap: "wrap",
  },
  input: {
    padding: "8px",
    borderRadius: "5px",
    border: "1px solid #ccc",
    flex: 1,
    minWidth: "140px",
  },
  btnAgregar: {
    color: "white",
    border: "none",
    padding: "8px 15px",
    borderRadius: "5px",
    cursor: "pointer",
    fontWeight: "bold",
  },
  tableContainer: {
    overflowY: "auto",
    maxHeight: "300px",
    border: "1px solid #e2e8f0",
    borderRadius: "5px",
  },
  tabla: { width: "100%", borderCollapse: "collapse" },
  th: {
    backgroundColor: "#f8fafc",
    padding: "10px",
    textAlign: "left",
    borderBottom: "1px solid #e2e8f0",
  },
  td: { padding: "10px", borderBottom: "1px solid #e2e8f0" },
  btnCerrar: {
    marginTop: "20px",
    padding: "10px",
    backgroundColor: "#34495e",
    color: "white",
    border: "none",
    borderRadius: "5px",
    cursor: "pointer",
    alignSelf: "flex-end",
  },
  btnEliminar: {
    background: "none",
    border: "none",
    cursor: "pointer",
    fontSize: "1.1rem",
    transition: "transform 0.2s",
  },
};
