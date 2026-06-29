// src/services/syncService.js
import { dbLocal } from '../config/dbLocal';

export const sincronizarReportes = async () => {
    const reportesPendientes = await dbLocal.reportes_pendientes
        .where('sync_status')
        .equals('pending')
        .toArray();

    if (reportesPendientes.length === 0) return;

    try {
        const response = await fetch('http://localhost:3000/api/bitacora/sincronizar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reportes: reportesPendientes })
        });

        const data = await response.json();

        if (data.exito) {
            await dbLocal.reportes_pendientes.bulkPut(
                reportesPendientes.map(reporte => ({ ...reporte, sync_status: 'synced' }))
            );
            window.dispatchEvent(new Event('reportes-sincronizados'));
            console.log('✅ Reportes sincronizados con MySQL');
        }
    } catch (error) {
        console.error('❌ Error al intentar sincronizar los reportes:', error);
    }
};

export const sincronizarUsuarios = async () => {
    if (!navigator.onLine) return { exito: false, mensaje: "Sin conexión" };

    try {
        const pendientes = await dbLocal.usuarios_pendientes.where('sync_status').equals('pending').toArray();
        if (pendientes.length === 0) return { exito: true };

        let sincronizados = 0;

        for (const usuario of pendientes) {
            const response = await fetch('http://localhost:3000/api/usuarios/nuevo', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(usuario)
            });

            if (response.ok) {
                await dbLocal.usuarios_pendientes.delete(usuario.idLocal);
                sincronizados++;
            }
        }
        
        if (sincronizados > 0) {
            console.log(`✅ ${sincronizados} usuarios sincronizados en segundo plano.`);
            window.dispatchEvent(new Event('datos-actualizados'));
        }
        return { exito: true, sincronizados };

    } catch (error) {
        console.error("❌ Error sincronizando usuarios:", error);
        return { exito: false };
    }
};

export const sincronizarEdiciones = async () => {
    if (!navigator.onLine) return { exito: false };
    try {
        const pendientes = await dbLocal.ediciones_pendientes.where('sync_status').equals('pending').toArray();
        if (pendientes.length === 0) return { exito: true };

        let sincronizados = 0;
        for (const edicion of pendientes) {
            const response = await fetch(`http://localhost:3000/api/usuarios/${edicion.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(edicion.payload) 
            });

            if (response.ok) {
                await dbLocal.ediciones_pendientes.delete(edicion.idLocal);
                sincronizados++;
            }
        }
        if (sincronizados > 0) window.dispatchEvent(new Event('datos-actualizados'));
        return { exito: true };
    } catch (error) {
        console.error("Error sincronizando ediciones:", error);
        return { exito: false };
    }
};

export const sincronizarEliminaciones = async () => {
    if (!navigator.onLine) return { exito: false };
    try {
        const pendientes = await dbLocal.eliminaciones_pendientes.where('sync_status').equals('pending').toArray();
        if (pendientes.length === 0) return { exito: true };

        let sincronizados = 0;
        for (const elim of pendientes) {
            
            // --- ENRUTAMIENTO INTELIGENTE ---
            let url = '';
            if (elim.rol === 'rutina_docente') {
                // Si la etiqueta dice que es una rutina, va a la ruta nueva
                url = `http://localhost:3000/api/rutina/${elim.id}`;
            } else {
                // Si no, asumimos que es un usuario (la lógica que ya tenías)
                url = `http://localhost:3000/api/usuarios/${elim.id}?rol=${elim.rol}`;
            }

            const response = await fetch(url, {
                method: 'DELETE'
            });

            if (response.ok) {
                await dbLocal.eliminaciones_pendientes.delete(elim.idLocal);
                sincronizados++;
            }
        }
        if (sincronizados > 0) window.dispatchEvent(new Event('datos-actualizados'));
        return { exito: true };
    } catch (error) {
        console.error("Error sincronizando eliminaciones:", error);
        return { exito: false };
    }
};

export const sincronizarVinculaciones = async () => {
    if (!navigator.onLine) return { exito: false };
    
    try {
        const pendientes = await dbLocal.vinculaciones_pendientes.where('sync_status').equals('pending').toArray();
        if (pendientes.length === 0) return { exito: true };

        let sincronizados = 0;
        
        for (const vin of pendientes) {
            let url = `http://localhost:3000/api/vinculaciones/${vin.tipo}`;
            let method = vin.accion === 'vincular' ? 'POST' : 'DELETE';
            let options = { method, headers: { 'Content-Type': 'application/json' } };

            if (vin.accion === 'vincular') {
                let body = { alumno_id: vin.alumno_id };
                if (vin.tipo === 'docente') body.docente_id = vin.usuario_id;
                if (vin.tipo === 'representante') {
                    body.representante_id = vin.usuario_id;
                    body.parentesco = vin.parentesco;
                }
                options.body = JSON.stringify(body);
            } else {
                url = `${url}/${vin.alumno_id}/${vin.usuario_id}`;
            }

            const response = await fetch(url, options);
            if (response.ok) {
                await dbLocal.vinculaciones_pendientes.delete(vin.idLocal);
                sincronizados++;
            }
        }
        
        if (sincronizados > 0) {
            window.dispatchEvent(new Event('vinculaciones-actualizadas'));
        }
        return { exito: true };
        
    } catch (error) {
        console.error("Error sincronizando vinculaciones:", error);
        return { exito: false };
    }
};

export const sincronizarObjetivos = async () => {
    const objetivosPendientes = await dbLocal.objetivos_pendientes
        .where('sync_status')
        .equals('pending')
        .toArray();

    if (objetivosPendientes.length === 0) return;

    try {
        const response = await fetch('http://localhost:3000/api/objetivos/sincronizar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ objetivos: objetivosPendientes })
        });

        const data = await response.json();

        if (data.exito) {
            const paraEliminar = objetivosPendientes.filter(obj => obj.estado === 'eliminado');
            if (paraEliminar.length > 0) {
                const idsAEliminar = paraEliminar.map(obj => obj.id);
                await dbLocal.objetivos_pendientes.bulkDelete(idsAEliminar);
            }

            const paraGuardar = objetivosPendientes.filter(obj => obj.estado !== 'eliminado');
            if (paraGuardar.length > 0) {
                await dbLocal.objetivos_pendientes.bulkPut(
                    paraGuardar.map(obj => ({ ...obj, sync_status: 'synced' }))
                );
            }

            console.log('✅ Objetivos sincronizados (Guardados y Eliminados) con éxito');
            window.dispatchEvent(new Event('objetivos-sincronizados'));
        }
    } catch (error) {
        console.error('❌ Error al sincronizar objetivos:', error);
    }
};

export const sincronizarMensajes = async () => {
    const mensajesPendientes = await dbLocal.mensajes_pendientes
        .where('sync_status').equals('pending').toArray();

    if (mensajesPendientes.length === 0) return;

    try {
        const token = localStorage.getItem('token'); 

        const response = await fetch('http://localhost:3000/api/mensajes/sincronizar', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify({ mensajes: mensajesPendientes })
        });

        const data = await response.json();

        if (data.exito) {
            await dbLocal.mensajes_pendientes.bulkPut(
                mensajesPendientes.map(msg => ({ ...msg, sync_status: 'synced' }))
            );
            window.dispatchEvent(new Event('mensajes-sincronizados'));
        }
    } catch (error) {
        console.error('Error al sincronizar mensajes:', error);
    }
};

export const sincronizarLecturas = async () => {
    const pendientes = await dbLocal.lecturas_pendientes
        .where('sync_status').equals('pending').toArray();

    if (pendientes.length === 0) return;

    try {
        const token = localStorage.getItem('token'); 

        const response = await fetch('http://localhost:3000/api/mensajes/lecturas/sincronizar', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify({ lecturas: pendientes })
        });

        const data = await response.json();

        if (data.exito) {
            await dbLocal.lecturas_pendientes.bulkDelete(pendientes.map(l => l.idLocal));
            console.log('Confirmaciones de lectura sincronizadas');
            window.dispatchEvent(new Event('lecturas-sincronizadas'));
        }
    } catch (error) {
        console.error('Error al sincronizar confirmaciones de lectura:', error);
    }
};

export const sincronizarBoletines = async () => {
    const pendientes = await dbLocal.boletines_pendientes
        .where('sync_status').equals('pending').toArray();

    if (pendientes.length === 0) return;

    try {
        const response = await fetch('http://localhost:3000/api/boletines/sincronizar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ boletines: pendientes })
        });

        const data = await response.json();

        if (data.exito) {
            const paraEliminar = pendientes.filter(bol => bol.estado === 'eliminado');
            if (paraEliminar.length > 0) {
                const idsAEliminar = paraEliminar.map(bol => bol.idLocal);
                await dbLocal.boletines_pendientes.bulkDelete(idsAEliminar);
            }

            const paraGuardar = pendientes.filter(bol => bol.estado !== 'eliminado');
            if (paraGuardar.length > 0) {
                await dbLocal.boletines_pendientes.bulkPut(
                    paraGuardar.map(bol => ({ ...bol, sync_status: 'synced' }))
                );
            }

            window.dispatchEvent(new Event('boletines-sincronizados'));
        }
    } catch (error) {
        console.error('Error al sincronizar boletines:', error);
    }
};

export const hidratarBaseDeDatosLocal = async () => {
    try {
        const token = localStorage.getItem('token');

        const response = await fetch('http://localhost:3000/api/sync/descargar', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });
        
        const data = await response.json();

        if (data.exito) {
            const { 
                mensajes, lecturas, boletines, evidencias, reportes, 
                objetivos, rutinas, usuarios, vinculaciones_docentes, 
                vinculaciones_representantes 
            } = data.datos;

            const mensajesLocal = mensajes.map(m => ({ ...m, sync_status: 'synced' }));
            const boletinesLocal = boletines.map(b => ({ ...b, sync_status: 'synced' }));
            const evidenciasLocal = evidencias.map(e => ({ ...e, sync_status: 'synced' }));
            const reportesLocal = reportes ? reportes.map(r => ({ ...r, sync_status: 'synced' })) : [];
            const objetivosLocal = objetivos ? objetivos.map(o => ({ ...o, sync_status: 'synced' })) : [];
            const rutinasLocal = rutinas ? rutinas.map(r => ({ ...r, sync_status: 'synced' })) : [];
            const usuariosLocal = usuarios ? usuarios.map(u => ({ ...u, sync_status: 'synced' })) : [];
            const lecturasLocal = lecturas ? lecturas.map(l => ({ ...l, sync_status: 'synced' })) : [];
            
            // Extraemos la tabla vinculaciones_docentes para rellenar vinculaciones_cache
            const vinculacionesCacheLocal = vinculaciones_docentes ? vinculaciones_docentes : [];

            // --- REPLICACIÓN DEL MODELO: Construimos la lista indexada para Docentes ---
            const docentesCacheMap = [];
            if (vinculaciones_docentes) {
                const docentesIds = [...new Set(vinculaciones_docentes.map(v => v.docente_id))];
                docentesIds.forEach(docId => {
                    const vinculos = vinculaciones_docentes.filter(v => v.docente_id === docId);
                    const listaAlumnos = vinculos.map(v => usuariosLocal.find(u => u.id === v.alumno_id)).filter(Boolean);
                    docentesCacheMap.push({ docente_id: docId, lista: listaAlumnos });
                });
            }

            // --- REPLICACIÓN DEL MODELO: Construimos la lista indexada para Representantes ---
            const representantesCacheMap = [];
            if (vinculaciones_representantes) {
                const repsIds = [...new Set(vinculaciones_representantes.map(v => v.representante_id))];
                repsIds.forEach(repId => {
                    const vinculos = vinculaciones_representantes.filter(v => v.representante_id === repId);
                    const listaHijos = vinculos.map(v => {
                        const hijo = usuariosLocal.find(u => u.id === v.alumno_id);
                        return hijo ? { ...hijo, condicion_principal: hijo.condicion_principal || 'Estudiante' } : null;
                    }).filter(Boolean);
                    representantesCacheMap.push({ docente_id: repId, lista: listaHijos });
                });
            }

            // Ejecutamos la transacción
            await dbLocal.transaction('rw', 
                'mensajes_pendientes', 'boletines_pendientes', 'evidencias_pendientes',
                'reportes_pendientes', 'objetivos_pendientes', 'rutina_pendientes',
                'usuarios_pendientes', 'vinculaciones_cache', 'lecturas_cache', 
                'docente_alumnos_cache', 
                async () => {
                    await dbLocal.mensajes_pendientes.clear();
                    await dbLocal.boletines_pendientes.clear();
                    await dbLocal.evidencias_pendientes.clear();
                    await dbLocal.reportes_pendientes.clear();
                    await dbLocal.objetivos_pendientes.clear();
                    await dbLocal.rutina_pendientes.clear();
                    await dbLocal.usuarios_pendientes.clear();
                    await dbLocal.vinculaciones_cache.clear();
                    await dbLocal.lecturas_cache.clear();
                    await dbLocal.docente_alumnos_cache.clear(); 

                    if (mensajesLocal.length > 0) await dbLocal.mensajes_pendientes.bulkPut(mensajesLocal);
                    if (boletinesLocal.length > 0) await dbLocal.boletines_pendientes.bulkPut(boletinesLocal);
                    if (evidenciasLocal.length > 0) await dbLocal.evidencias_pendientes.bulkPut(evidenciasLocal);
                    if (reportesLocal.length > 0) await dbLocal.reportes_pendientes.bulkPut(reportesLocal);
                    if (objetivosLocal.length > 0) await dbLocal.objetivos_pendientes.bulkPut(objetivosLocal);
                    if (rutinasLocal.length > 0) await dbLocal.rutina_pendientes.bulkPut(rutinasLocal);
                    if (usuariosLocal.length > 0) await dbLocal.usuarios_pendientes.bulkPut(usuariosLocal);
                    if (lecturasLocal.length > 0) await dbLocal.lecturas_cache.bulkPut(lecturasLocal);
                    
                    if (vinculacionesCacheLocal.length > 0) await dbLocal.vinculaciones_cache.bulkPut(vinculacionesCacheLocal);
                    
                    if (docentesCacheMap.length > 0) await dbLocal.docente_alumnos_cache.bulkPut(docentesCacheMap);
                    if (representantesCacheMap.length > 0) await dbLocal.docente_alumnos_cache.bulkPut(representantesCacheMap);
                }
            );

            window.dispatchEvent(new Event('datos-actualizados'));
            console.log("¡Base de datos local completamente hidratada con todas las tablas!");
        }
    } catch (error) {
        console.error('Error al hidratar Dexie desde MySQL:', error);
    }
};

export const sincronizarEvidencias = async () => {
    const pendientes = await dbLocal.evidencias_pendientes
        .where('sync_status').equals('pending').toArray();

    if (pendientes.length === 0) return;

    try {
        const token = localStorage.getItem('token'); 
        
        const response = await fetch('http://localhost:3000/api/evidencias/sincronizar', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify({ evidencias: pendientes })
        });

        const data = await response.json();

        if (data.exito) {
            const paraEliminar = pendientes.filter(ev => ev.estado === 'eliminado');
            if (paraEliminar.length > 0) {
                await dbLocal.evidencias_pendientes.bulkDelete(paraEliminar.map(ev => ev.idLocal));
            }

            const paraGuardar = pendientes.filter(ev => ev.estado !== 'eliminado');
            if (paraGuardar.length > 0) {
                await dbLocal.evidencias_pendientes.bulkPut(
                    paraGuardar.map(ev => ({ ...ev, sync_status: 'synced' }))
                );
            }

            window.dispatchEvent(new Event('evidencias-sincronizadas'));
        }
    } catch (error) {
        console.error('Error al sincronizar evidencias:', error);
    }
};

export const sincronizarRutina = async () => {
    const pendientes = await dbLocal.rutina_pendientes
        .where('sync_status').equals('pending').toArray();

    if (pendientes.length === 0) return;

    try {
        const response = await fetch('http://localhost:3000/api/rutina/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rutinas: pendientes })
        });

        const data = await response.json();

        if (data.exito) {
            const actualizados = pendientes.map(r => ({ ...r, sync_status: 'synced' }));
            await dbLocal.rutina_pendientes.bulkPut(actualizados);
        }
    } catch (error) {
        console.error('Error al sincronizar rutinas:', error);
    }
};

// --- NUEVA FUNCIÓN: SINCRONIZAR MOVIMIENTOS MASIVOS DE GRUPOS ---
export const sincronizarMovimientosGrupos = async () => {
    if (!navigator.onLine) return { exito: false };

    try {
        const pendientes = await dbLocal.movimientos_pendientes.where('sync_status').equals('pending').toArray();
        if (pendientes.length === 0) return { exito: true };

        let sincronizados = 0;

        for (const mov of pendientes) {
            try {
                const response = await fetch('http://localhost:3000/api/grupos/mover', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        accion: mov.accion,
                        docenteOrigenId: mov.docenteOrigenId,
                        docenteDestinoId: mov.docenteDestinoId
                    })
                });

                const data = await response.json();

                if (data.exito) {
                    await dbLocal.movimientos_pendientes.delete(mov.id);
                    sincronizados++;
                }
            } catch (err) {
                console.error('Error sincronizando un movimiento específico:', err);
            }
        }

        if (sincronizados > 0) {
            console.log(`✅ ${sincronizados} movimientos de grupos sincronizados.`);
            // Disparamos el evento para que las interfaces se refresquen
            window.dispatchEvent(new Event('datos-actualizados'));
            window.dispatchEvent(new Event('vinculaciones-actualizadas'));
        }
        return { exito: true };
    } catch (error) {
        console.error("❌ Error general al sincronizar movimientos de grupos:", error);
        return { exito: false };
    }
};