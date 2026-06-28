const express = require('express');
const cors = require('cors');
require('dotenv').config();
require('./config/db');

// Inicializamos Express
const app = express();

// Middlewares (Los filtros por los que pasa la información)
app.use(cors()); // Permite peticiones desde React
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Ruta de prueba básica para ver si el servidor responde
app.get('/', (req, res) => {
    res.json({ mensaje: 'El servidor esta funcionando correctamente' });
});


// Importamos las rutas
const alumnosRoutes = require('./routes/alumnos.routes');
const bitacoraRoutes = require('./routes/bitacora.routes'); 
const dashboardRoutes = require('./routes/dashboard.routes');
const usuarioRoutes = require('./routes/usuario.routes');
const vinculacionRoutes = require('./routes/vinculacion.routes');
const authRoutes = require('./routes/auth.routes');
const docenteRoutes = require('./routes/docente.routes');
const objetivosRoutes = require('./routes/objetivos.routes');
const mensajesRoutes = require('./routes/mensajes.routes');
const boletinesRoutes = require('./routes/boletines.routes');
const syncRoutes = require('./routes/sync.routes');
const evidenciasRoutes = require('./routes/evidencias.routes');
const rutinaRoutes = require('./routes/rutina.routes');

// --- NUEVA RUTA: GESTOR DE GRUPOS ---
const gruposRoutes = require('./routes/grupos.routes');


// Le decimos a Express que use esas rutas
app.use('/api/alumnos', alumnosRoutes);
app.use('/api/bitacora', bitacoraRoutes); 
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api/vinculaciones', vinculacionRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/docentes', docenteRoutes);
app.use('/api/objetivos', objetivosRoutes);
app.use('/api/mensajes', mensajesRoutes);
app.use('/api/boletines', boletinesRoutes);
app.use('/api/sync', syncRoutes);
app.use('/api/evidencias', evidenciasRoutes);
app.use('/api/rutina', rutinaRoutes);

// --- NUEVO ENDPOINT: GESTOR DE GRUPOS ---
app.use('/api/grupos', gruposRoutes);


// Definimos el puerto
const PORT = process.env.PORT || 3000;

// Encendemos el servidor
app.listen(PORT, () => {
    console.log(`Servidor en el puerto ${PORT}`);
});