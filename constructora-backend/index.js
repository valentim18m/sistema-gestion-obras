// 1. Importar las librerías necesarias
require("dotenv").config();
const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const puerto = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "mi_secreto_super_seguro_123";

app.use(cors());
app.use(express.json());

// 2. Configurar conexión MySQL
const conexion = mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "constructora_api",
  password: process.env.DB_PASSWORD || "GimnasioAtomPorton123!",
  database: process.env.DB_NAME || "db_constructora",
});

conexion.connect((error) => {
  if (error) return console.error("Error MySQL:", error.message);
  console.log("¡Conectado a db_constructora!");
});

// ==========================================
// FUNCIÓN AUXILIAR: BITÁCORA DE AUDITORÍA
// ==========================================
const registrarEnBitacora = (idUsuario, accion, detalles) => {
  if (!idUsuario) return;
  const query = `INSERT INTO bitacora_auditoria (id_usuario, accion, tabla_afectada, detalles_anteriores) VALUES (?, ?, ?, ?)`;
  conexion.query(query, [idUsuario, accion, "obras", detalles], (err) => {
    if (err) console.error("Error guardando en bitácora:", err);
  });
};

// 3. MIDDLEWARES DE SEGURIDAD
const verificarToken = (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) return res.status(403).json({ error: "Acceso denegado." });

  jwt.verify(token, JWT_SECRET, (err, usuario) => {
    if (err)
      return res.status(401).json({ error: "Token inválido o expirado." });
    req.usuario = usuario;
    next();
  });
};

const esAdmin = (req, res, next) => {
  if (!req.usuario || req.usuario.rol !== 1) {
    return res.status(403).json({
      error:
        "Acceso denegado. Solo los administradores pueden realizar esta acción.",
    });
  }
  next();
};

// ==========================================
// RUTAS DE LA API
// ==========================================

app.get("/", (req, res) => res.send("Backend funcionando."));

// --- RUTA LOGIN ---
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: "Faltan datos" });

  const query = "SELECT * FROM usuarios WHERE email = ? AND activo = 1";
  conexion.query(query, [email], async (err, resultados) => {
    if (err) return res.status(500).json({ error: "Error del servidor" });
    if (resultados.length === 0)
      return res.status(401).json({ error: "Credenciales incorrectas" });

    const usuario = resultados[0];
    const passwordValida = await bcrypt.compare(
      password,
      usuario.password_hash,
    );

    if (passwordValida) {
      const token = jwt.sign(
        { id: usuario.id_usuario, rol: usuario.id_rol },
        JWT_SECRET,
        { expiresIn: "8h" },
      );
      res.json({
        token,
        usuario: {
          id: usuario.id_usuario,
          nombre: usuario.nombre_completo,
          rol: usuario.id_rol,
        },
      });
    } else {
      res.status(401).json({ error: "Credenciales incorrectas" });
    }
  });
});

// --- RUTA REGISTRO ---
app.post("/registro", async (req, res) => {
  const { nombre_completo, email, password } = req.body;

  if (!nombre_completo || !email || !password) {
    return res.status(400).json({ error: "Todos los campos son obligatorios" });
  }

  try {
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const query =
      "INSERT INTO usuarios (nombre_completo, email, password_hash, id_rol, activo) VALUES (?, ?, ?, 2, 1)";
    conexion.query(query, [nombre_completo, email, password_hash], (err) => {
      if (err) {
        if (err.code === "ER_DUP_ENTRY")
          return res.status(400).json({ error: "El email ya está registrado" });
        return res.status(500).json({ error: "Error interno del servidor" });
      }
      res.status(201).json({ mensaje: "Usuario registrado con éxito" });
    });
  } catch (error) {
    res.status(500).json({ error: "Error procesando el registro" });
  }
});

// ==========================================
// RUTAS DE INVENTARIO Y MATERIALES
// ==========================================

app.get("/materiales", (req, res) => {
  const query = "SELECT id_material, nombre, unidad_medida FROM materiales";
  conexion.query(query, (err, resultados) => {
    if (err)
      return res.status(500).json({ error: "Error interno del servidor" });
    res.json(resultados);
  });
});

app.post("/obras/:id/inventario", verificarToken, (req, res) => {
  const id_obra = req.params.id;
  const { id_material, cantidad } = req.body;

  if (!id_material || cantidad === undefined) {
    return res
      .status(400)
      .json({ error: "El material y la cantidad son obligatorios" });
  }

  const tipo_movimiento = cantidad > 0 ? "INGRESO" : "EGRESO";
  const id_usuario = req.usuario.id;

  const queryMov = `INSERT INTO movimientos (id_obra, id_usuario, tipo_movimiento) VALUES (?, ?, ?)`;

  conexion.query(
    queryMov,
    [id_obra, id_usuario, tipo_movimiento],
    (err, resMov) => {
      if (err) {
        console.error("❌ ERROR SQL EN MOVIMIENTOS:", err.message);
        return res
          .status(500)
          .json({ error: "Error al registrar el movimiento" });
      }

      const id_movimiento_generado = resMov.insertId;
      const queryDetalle = `INSERT INTO detalle_movimientos (id_movimiento, id_material, cantidad) VALUES (?, ?, ?)`;

      conexion.query(
        queryDetalle,
        [id_movimiento_generado, id_material, cantidad],
        (errDetalle) => {
          if (errDetalle) console.error("Error en detalle:", errDetalle);

          const queryInventario = `
            INSERT INTO inventario_obra (id_obra, id_material, cantidad_disponible) 
            VALUES (?, ?, ?) 
            ON DUPLICATE KEY UPDATE cantidad_disponible = cantidad_disponible + VALUES(cantidad_disponible)
          `;

          conexion.query(
            queryInventario,
            [id_obra, id_material, cantidad],
            (errInv) => {
              if (errInv)
                return res
                  .status(500)
                  .json({ error: "Error al actualizar el stock final" });

              registrarEnBitacora(
                id_usuario,
                tipo_movimiento,
                `Registró un ${tipo_movimiento} de ${cantidad} unidades del material #${id_material} en la obra #${id_obra}`,
              );

              res.status(200).json({
                mensaje: "Movimiento de inventario registrado correctamente",
              });
            },
          );
        },
      );
    },
  );
});

app.get("/obras/:id/inventario", (req, res) => {
  const id_obra = req.params.id;
  const query = `
    SELECT io.id_inventario, io.id_material, m.nombre, m.unidad_medida, io.cantidad_disponible 
    FROM inventario_obra io
    JOIN materiales m ON io.id_material = m.id_material
    WHERE io.id_obra = ?
  `;
  conexion.query(query, [id_obra], (err, resultados) => {
    if (err)
      return res.status(500).json({ error: "Error interno del servidor" });
    res.json(resultados);
  });
});

app.delete("/obras/:id_obra/inventario/:id_material", (req, res) => {
  const { id_obra, id_material } = req.params;
  const query =
    "DELETE FROM inventario_obra WHERE id_obra = ? AND id_material = ?";
  conexion.query(query, [id_obra, id_material], (err) => {
    if (err)
      return res.status(500).json({ error: "Error interno del servidor" });
    res.status(200).json({ mensaje: "Material eliminado con éxito" });
  });
});

// ==========================================
// RUTAS DE OBRAS
// ==========================================

app.get("/obras", verificarToken, (req, res) => {
  const query = "SELECT * FROM obras ORDER BY creado_en DESC";
  conexion.query(query, (err, resultados) => {
    if (err)
      return res.status(500).json({ error: "Error obteniendo las obras" });
    res.json(resultados);
  });
});

app.post("/obras", verificarToken, esAdmin, (req, res) => {
  const { nombre, direccion, fecha_inicio, fecha_fin_estimada } = req.body;

  if (!nombre || !direccion) {
    return res
      .status(400)
      .json({ error: "El nombre y la dirección son obligatorios" });
  }

  const query = `INSERT INTO obras (nombre, direccion, fecha_inicio, fecha_fin_estimada) VALUES (?, ?, ?, ?)`;
  conexion.query(
    query,
    [nombre, direccion, fecha_inicio, fecha_fin_estimada],
    (err, resultados) => {
      if (err)
        return res.status(500).json({ error: "Error al guardar la obra" });

      registrarEnBitacora(req.usuario.id, "CREAR", `Creó la obra: ${nombre}`);

      res.status(201).json({
        mensaje: "Obra creada con éxito",
        id_obra: resultados.insertId,
      });
    },
  );
});

app.put("/obras/:id", verificarToken, (req, res) => {
  const id_obra = req.params.id;
  const { nombre, direccion, fecha_inicio, fecha_fin_estimada, estado } =
    req.body;

  if (!nombre || !direccion)
    return res.status(400).json({ error: "Obligatorios incompletos" });

  const fechaInicioDB = fecha_inicio ? fecha_inicio : null;
  const fechaFinDB = fecha_fin_estimada ? fecha_fin_estimada : null;

  const query = `UPDATE obras SET nombre = ?, direccion = ?, fecha_inicio = ?, fecha_fin_estimada = ?, estado = ? WHERE id_obra = ?`;

  conexion.query(
    query,
    [nombre, direccion, fechaInicioDB, fechaFinDB, estado, id_obra],
    (err) => {
      if (err) return res.status(500).json({ error: "Error interno en la BD" });

      registrarEnBitacora(
        req.usuario.id,
        "EDITAR",
        `Actualizó la obra #${id_obra} al estado: ${estado}`,
      );

      res.status(200).json({ mensaje: "Obra actualizada correctamente" });
    },
  );
});
app.delete("/obras/:id", verificarToken, esAdmin, (req, res) => {
  const id_obra = req.params.id;

  // 1. Limpiamos registros hijos para evitar errores de clave foránea
  const delDetalles = `
    DELETE dm FROM detalle_movimientos dm
    JOIN movimientos m ON dm.id_movimiento = m.id_movimiento
    WHERE m.id_obra = ?
  `;

  conexion.query(delDetalles, [id_obra], (err1) => {
    if (err1)
      return res
        .status(500)
        .json({ error: "Error limpiando detalles de movimientos" });

    conexion.query(
      "DELETE FROM movimientos WHERE id_obra = ?",
      [id_obra],
      (err2) => {
        if (err2)
          return res.status(500).json({ error: "Error limpiando movimientos" });

        conexion.query(
          "DELETE FROM inventario_obra WHERE id_obra = ?",
          [id_obra],
          (err3) => {
            if (err3)
              return res
                .status(500)
                .json({ error: "Error limpiando inventario" });

            // 2. Ahora sí eliminamos la obra
            conexion.query(
              "DELETE FROM obras WHERE id_obra = ?",
              [id_obra],
              (err4, result) => {
                if (err4)
                  return res
                    .status(500)
                    .json({ error: "Error al eliminar la obra" });

                if (result.affectedRows === 0) {
                  return res.status(404).json({ error: "Obra no encontrada" });
                }

                registrarEnBitacora(
                  req.usuario.id,
                  "ELIMINAR",
                  `Eliminó la obra #${id_obra} y sus registros asociados`,
                );

                res
                  .status(200)
                  .json({ mensaje: "Obra eliminada correctamente" });
              },
            );
          },
        );
      },
    );
  });
});

// ==========================================
// RUTAS DE GESTIÓN DE USUARIOS (PANEL ADMIN)
// ==========================================

app.get("/usuarios", verificarToken, esAdmin, (req, res) => {
  const query =
    "SELECT id_usuario, nombre_completo, email, id_rol, activo FROM usuarios";

  conexion.query(query, (err, resultados) => {
    if (err) {
      console.error("Error SQL al obtener usuarios:", err);
      return res.status(500).json({ error: "Error obteniendo usuarios" });
    }
    res.json(resultados);
  });
});

app.put("/usuarios/:id/rol", verificarToken, esAdmin, (req, res) => {
  const id_usuario_modificado = req.params.id;
  const { id_rol } = req.body;

  if (!id_rol) {
    return res.status(400).json({ error: "El nuevo rol es obligatorio" });
  }

  if (Number(id_usuario_modificado) === req.usuario.id) {
    return res
      .status(400)
      .json({ error: "No podés cambiar tu propio rol de administrador." });
  }

  const query = "UPDATE usuarios SET id_rol = ? WHERE id_usuario = ?";
  conexion.query(query, [id_rol, id_usuario_modificado], (err) => {
    if (err) return res.status(500).json({ error: "Error interno en la BD" });

    registrarEnBitacora(
      req.usuario.id,
      "CAMBIO ROL",
      `Actualizó los permisos del usuario #${id_usuario_modificado} al rol ${id_rol}`,
    );

    res.status(200).json({ mensaje: "Permisos actualizados correctamente" });
  });
});

// ==========================================
// RUTAS DE REPORTES Y EXPORTACIÓN
// ==========================================

app.get("/reportes/auditoria", verificarToken, esAdmin, (req, res) => {
  const query = `
    SELECT b.id_log, u.nombre_completo, b.accion, b.tabla_afectada, b.detalles_anteriores, b.fecha 
    FROM bitacora_auditoria b
    LEFT JOIN usuarios u ON b.id_usuario = u.id_usuario
    ORDER BY b.fecha DESC
  `;

  conexion.query(query, (err, resultados) => {
    if (err)
      return res.status(500).json({ error: "Error generando el reporte" });

    let csv = "\ufeffID_Log;Usuario;Accion;Tabla;Detalles;Fecha\n";

    resultados.forEach((fila) => {
      const detallesLimpios = fila.detalles_anteriores
        ? fila.detalles_anteriores.replace(/;/g, " ")
        : "";
      const usuario = fila.nombre_completo || "Sistema";
      csv += `${fila.id_log};${usuario};${fila.accion};${fila.tabla_afectada};${detallesLimpios};${fila.fecha}\n`;
    });

    res.header("Content-Type", "text/csv; charset=utf-8");
    res.attachment("Auditoria_Constructora.csv");
    return res.send(csv);
  });
});

app.get("/reportes/metricas", verificarToken, (req, res) => {
  const queryObras = `
    SELECT COALESCE(NULLIF(estado, ''), 'Planificación') AS name, COUNT(*) AS value
    FROM obras
    GROUP BY name
  `;

  const queryStock = `
    SELECT 
      m.nombre AS name,
      m.unidad_medida,
      COALESCE(SUM(io.cantidad_disponible), 0) AS stock_actual,
      COALESCE(m.stock_minimo_alerta, 0) AS stock_minimo
    FROM materiales m
    LEFT JOIN inventario_obra io ON m.id_material = io.id_material
    GROUP BY m.id_material, m.nombre, m.unidad_medida, m.stock_minimo_alerta
    ORDER BY stock_actual ASC
  `;

  const queryMovimientos = `
    SELECT 
      o.nombre AS obra,
      SUM(CASE WHEN mov.tipo_movimiento = 'INGRESO' THEN dm.cantidad ELSE 0 END) AS ingresos,
      SUM(CASE WHEN mov.tipo_movimiento = 'EGRESO' THEN ABS(dm.cantidad) ELSE 0 END) AS egresos
    FROM movimientos mov
    JOIN detalle_movimientos dm ON mov.id_movimiento = dm.id_movimiento
    JOIN obras o ON mov.id_obra = o.id_obra
    GROUP BY o.id_obra, o.nombre
    LIMIT 6
  `;

  const queryAvance = `
    SELECT id_obra, nombre, estado, fecha_inicio, fecha_fin_estimada
    FROM obras
    ORDER BY creado_en DESC
    LIMIT 6
  `;

  conexion.query(queryObras, (err1, obrasPorEstado) => {
    if (err1)
      return res.status(500).json({ error: "Error en métricas de obras" });

    conexion.query(queryStock, (err2, stockMateriales) => {
      if (err2)
        return res.status(500).json({ error: "Error en métricas de stock" });

      conexion.query(queryMovimientos, (err3, movimientosPorObra) => {
        if (err3) {
          console.error("Error en movimientos:", err3.message);
          movimientosPorObra = [];
        }

        conexion.query(queryAvance, (err4, avanceObras) => {
          if (err4) avanceObras = [];

          res.json({
            obrasPorEstado,
            stockMateriales,
            movimientosPorObra,
            avanceObras,
          });
        });
      });
    });
  });
});

// ==========================================
// 4. INICIAR EL SERVIDOR
// ==========================================
app.listen(puerto, () => console.log(`Servidor en http://localhost:${puerto}`));
