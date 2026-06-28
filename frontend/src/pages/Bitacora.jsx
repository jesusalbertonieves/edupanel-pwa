// src/pages/Bitacora.jsx
import { useState, useEffect } from 'react';
import { dbLocal } from '../config/dbLocal';
import { sincronizarReportes } from '../services/syncService';

export default function Bitacora() {
    const [mensaje, setMensaje] = useState({ texto: '', tipo: '' });
    const [pendientes, setPendientes] = useState(0);
    const [formulario, setFormulario] = useState({
        alumno_id: '1',
        tipo_reporte: 'logro',
        contenido: ''
    });

    // Revisa cuántos reportes hay en Dexie al abrir la página
    const contarPendientes = async () => {
        const cantidad = await dbLocal.reportes_pendientes.where('sync_status').equals('pending').count();
        setPendientes(cantidad);
    };

    useEffect(() => {
        contarPendientes();
    }, []);

    const manejarCambio = (e) => {
        setFormulario({ ...formulario, [e.target.name]: e.target.value });
    };

    const guardarReporteOffline = async (e) => {
        e.preventDefault();
        try {
            const nuevoReporte = {
                id: crypto.randomUUID(),
                alumno_id: parseInt(formulario.alumno_id),
                autor_id: 2, // Simulamos a la Prof. Ana
                tipo_reporte: formulario.tipo_reporte,
                contenido: formulario.contenido,
                fecha_hora_local: new Date().toISOString().slice(0, 19).replace('T', ' '),
                sync_status: 'pending'
            };

            await dbLocal.reportes_pendientes.add(nuevoReporte);

            setFormulario({ ...formulario, contenido: '' });
            setMensaje({ texto: '📝 Guardado localmente (Modo Offline)', tipo: 'exito' });
            contarPendientes(); // Actualizamos el contador visual

            setTimeout(() => setMensaje({ texto: '', tipo: '' }), 3000);

        } catch (error) {
            console.error('Error guardando en Dexie:', error);
            setMensaje({ texto: 'Hubo un error al guardar el reporte.', tipo: 'error' });
        }
    };

    // La magia: Dispara el servicio de sincronización
    const ejecutarSincronizacion = async () => {
        setMensaje({ texto: 'Sincronizando con el servidor...', tipo: 'info' });
        const resultado = await sincronizarReportes();

        if (resultado.exito && resultado.sincronizados > 0) {
            setMensaje({ texto: `✅ ¡${resultado.sincronizados} reportes subidos a la nube!`, tipo: 'exito' });
        } else if (resultado.exito) {
            setMensaje({ texto: 'Nube actualizada. No hay reportes nuevos.', tipo: 'info' });
        } else {
            setMensaje({ texto: resultado.mensaje, tipo: 'error' });
        }

        contarPendientes();
        setTimeout(() => setMensaje({ texto: '', tipo: '' }), 4000);
    };

    return (
        <div className="p-8 max-w-3xl mx-auto">
            <div className="flex justify-between items-start mb-8">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Nueva Entrada de Bitácora</h1>
                    <p className="text-slate-500 text-sm mt-1">Registro asíncrono para docentes</p>
                </div>

                {/* Botón de Sincronización Manual */}
                <button
                    onClick={ejecutarSincronizacion}
                    className="flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                    <span>☁️</span>
                    Sincronizar Ahora
                    {pendientes > 0 && (
                        <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full animate-pulse">
                            {pendientes}
                        </span>
                    )}
                </button>
            </div>

            {mensaje.texto && (
                <div className={`p-4 mb-6 rounded-lg text-sm font-medium border ${mensaje.tipo === 'exito' ? 'bg-green-50 text-green-700 border-green-200' :
                        mensaje.tipo === 'error' ? 'bg-red-50 text-red-700 border-red-200' :
                            'bg-blue-50 text-blue-700 border-blue-200'
                    }`}>
                    {mensaje.texto}
                </div>
            )}

            <form onSubmit={guardarReporteOffline} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-6">

                <div className="grid grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Estudiante</label>
                        <select name="alumno_id" value={formulario.alumno_id} onChange={manejarCambio} className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
                            <option value="1">Lucas García (Autismo Grado 1)</option>
                            <option value="2">María Sánchez (TDAH)</option>
                            <option value="3">Tomás Pérez (Síndrome de Down)</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Tipo de Reporte</label>
                        <select name="tipo_reporte" value={formulario.tipo_reporte} onChange={manejarCambio} className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500">
                            <option value="logro">Logro Alcanzado</option>
                            <option value="alerta_conductual">Alerta Conductual</option>
                            <option value="reporte_hogar">Reporte del Hogar</option>
                            <option value="general">Observación General</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Detalles de la observación</label>
                    <textarea required name="contenido" value={formulario.contenido} onChange={manejarCambio} rows="5" placeholder="Escribe los detalles aquí..." className="w-full border border-slate-200 rounded-lg p-3 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"></textarea>
                </div>

                <div className="flex justify-end">
                    <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-lg transition-colors shadow-sm">
                        Guardar Entrada
                    </button>
                </div>
            </form>
        </div>
    );
}