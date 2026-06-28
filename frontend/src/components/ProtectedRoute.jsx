// src/components/ProtectedRoute.jsx
import { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

export default function ProtectedRoute({ children, rolPermitido }) {
    const { usuario, cargando } = useContext(AuthContext);

    // Mientras React verifica el localStorage, mostramos una pantalla en blanco o un spinner
    if (cargando) return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500">Cargando sistema...</div>;

    // Si no hay usuario, lo mandamos al Login
    if (!usuario) {
        return <Navigate to="/login" replace />;
    }

    // Si pasamos un rol específico (ej. 'admin') y el usuario no lo es, lo mandamos a una ruta segura
    if (rolPermitido && usuario.rol !== rolPermitido) {
        return <Navigate to="/no-autorizado" replace />; 
    }

    // Si todo está bien, lo dejamos pasar al componente (ej. Dashboard)
    return children;
}