import { useState, useEffect } from "react";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import Registro from "./components/Registro";
import { Toaster, toast } from "sonner";

// ==========================================
// COMPONENTE PRINCIPAL (APP)
// ==========================================
export default function App() {
  const [usuarioLogueado, setUsuarioLogueado] = useState(null);
  const [mostrarRegistro, setMostrarRegistro] = useState(false);

  // Efecto para mantener la sesión al presionar F5
  useEffect(() => {
    const tokenGuardado = localStorage.getItem("token");
    const usuarioGuardado = localStorage.getItem("usuario");

    if (tokenGuardado && usuarioGuardado) {
      setUsuarioLogueado(JSON.parse(usuarioGuardado));
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");
    setUsuarioLogueado(null);
    setMostrarRegistro(false);
    toast.info("Sesión cerrada correctamente");
  };

  return (
    <>
      <Toaster richColors position="top-right" closeButton />
      {usuarioLogueado ? (
        <Dashboard usuario={usuarioLogueado} onLogout={handleLogout} />
      ) : mostrarRegistro ? (
        <Registro irALogin={() => setMostrarRegistro(false)} />
      ) : (
        <Login
          onLoginSuccess={(usuario) => setUsuarioLogueado(usuario)}
          irARegistro={() => setMostrarRegistro(true)}
        />
      )}
    </>
  );
}
