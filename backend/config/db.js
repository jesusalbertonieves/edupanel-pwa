// /backend/config/db.js

const mysql = require('mysql2/promise');
require('dotenv').config();

// Creamos un "pool" de conexiones en lugar de una sola. 
// Esto es más eficiente para cuando múltiples usuarios usan la PWA al mismo tiempo.
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Probamos la conexión al iniciar
pool.getConnection()
    .then(connection => {
        console.log('Conexión exitosa a la base de datos');
        connection.release();
    })
    .catch(error => {
        console.error('Error al conectar a la base de datos:', error.message);
    });

module.exports = pool;