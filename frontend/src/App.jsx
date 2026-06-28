// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './layouts/Layout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import MisAlumnos from './pages/MisAlumnos';
import ExpedienteAlumno from './pages/ExpedienteAlumno';
import GeneradorRutina from './pages/GeneradorRutina';
import BandejaMensajes from './components/BandejaMensajes';
import GestorGrupos from './pages/GestorGrupos';
// 1. IMPORTAMOS EL NUEVO COMPONENTE DEL REPRESENTANTE
import PortalFamiliar from './pages/PortalFamiliar'; 


function App() {
  return (
    // Envolvemos toda la app para que el Contexto recuerde al usuario
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          
          {/* RUTA PÚBLICA: El Login */}
          <Route path="/login" element={<Login />} />

          {/* RUTA PROTEGIDA: Dashboard del Administrador */}
          <Route 
            path="/" 
            element={
              <ProtectedRoute rolPermitido="admin">
                <Layout>
                  <Dashboard />
                </Layout>
              </ProtectedRoute>
            } 
          />

          {/* RUTA PROTEGIDA: Asignación de Docentes (Admin) */}
          <Route 
            path="/asignacion-docentes" 
            element={
              <ProtectedRoute rolPermitido="admin">
                <Layout>
                  <GestorGrupos />
                </Layout>
              </ProtectedRoute>
            } 
          />

          {/* RUTA PROTEGIDA: Portal del Docente */}
          <Route 
            path="/mis-alumnos" 
            element={
              <ProtectedRoute rolPermitido="docente">
                <Layout>
                  <MisAlumnos />
                </Layout>
              </ProtectedRoute>
            } 
          />

          {/* RUTA PROTEGIDA: BANDEJA DE ENTRADA */}
          <Route 
            path="/bandeja" 
            element={
              <ProtectedRoute>
                <Layout>
                  <BandejaMensajes />
                </Layout>
              </ProtectedRoute>
            } 
          />

          {/* RUTA PROTEGIDA: Generador de Rutina */}
          <Route 
            path="/rutina" 
            element={
              <ProtectedRoute>
                <Layout>
                  <GeneradorRutina />
                </Layout>
              </ProtectedRoute>
            } 
          />

          {/* RUTA PROTEGIDA: Expediente del Alumno */}
          {/* 2. CAMBIO: Quitamos el rolPermitido="docente" para que el representante también pueda entrar */}
          <Route 
            path="/alumno/:id" 
            element={
              <ProtectedRoute>
                <Layout>
                  <ExpedienteAlumno />
                </Layout>
              </ProtectedRoute>
            } 
          />

          {/* RUTA PROTEGIDA: Portal del Representante */}
          <Route 
            path="/portal-familiar" 
            element={
              <ProtectedRoute rolPermitido="representante">
                <Layout>
                  {/* 3. CAMBIO: Reemplazamos el texto "En construcción" por el componente real */}
                  <PortalFamiliar />
                </Layout>
              </ProtectedRoute>
            } 
          />

          {/* RUTA DE ESCAPE: Si alguien escribe una URL rara, lo devolvemos al inicio */}
          <Route path="*" element={<Navigate to="/" replace />} />

        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;