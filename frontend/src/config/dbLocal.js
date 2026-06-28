// src/config/dbLocal.js
import Dexie from 'dexie';

export const dbLocal = new Dexie('EscuelaOfflineDB');

// Mantenemos la versión 5 para registro histórico de Dexie
dbLocal.version(5).stores({
    reportes_pendientes: '++idLocal, id, alumno_id, autor_id, tipo_reporte, contenido, fecha_hora_local, sync_status',
    usuarios_pendientes: '++idLocal, id, nombre_completo, email, password, rol, condicion_principal, sync_status',
    ediciones_pendientes: '++idLocal, id, payload, sync_status',
    eliminaciones_pendientes: '++idLocal, id, rol, sync_status',
    vinculaciones_pendientes: '++idLocal, accion, tipo, alumno_id, usuario_id, parentesco, sync_status',
    vinculaciones_cache: 'alumno_id',
    docente_alumnos_cache: 'docente_id',
    objetivos_pendientes: '++idLocal, id, alumno_id, docente_id, titulo, estado, orden, sync_status',
    mensajes_pendientes: '++idLocal, id, alumno_id, emisor_id, contenido, fecha_hora, leido, sync_status',
    boletines_pendientes: '++idLocal, id, alumno_id, nombre_archivo, fecha_subida, sync_status',
    evidencias_pendientes: '++idLocal, id, alumno_id, tipo, nombre_archivo, fecha_subida, estado, sync_status',
    rutina_pendientes: '++idLocal, id, docente_id, dia, texto, duracion, estado, orden, sync_status'
});

// Versión 6: Añadimos las tablas pivote de lectura relacional
dbLocal.version(6).stores({
    lecturas_cache: '++idLocal, mensaje_id, usuario_id, leido',
    lecturas_pendientes: '++idLocal, mensaje_id, usuario_id, sync_status',
    representante_alumnos_cache: 'representante_id'
});

// --- SOLUCIÓN: SALTAMOS A LA VERSIÓN 8 PARA FORZAR LA ACTUALIZACIÓN ---
dbLocal.version(8).stores({
    movimientos_pendientes: '++id, accion, docenteOrigenId, docenteDestinoId, sync_status, timestamp'
});

dbLocal.version(9).stores({
    sesion_cache: 'id' // Solo guardará el ID y la foto en Base64
});