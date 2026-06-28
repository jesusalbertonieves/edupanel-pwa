// backend/crearAdmin.js
const bcrypt = require('bcrypt');
const db = require('./config/db'); // Conectamos a tu base de datos

const crearPrimerAdmin = async () => {
    try {
        // Datos del administrador maestro
        const id = "admin-maestro-001"; // O usa crypto.randomUUID() si tu BD lo exige
        const nombre = "Administrador Principal";
        const email = "admin@gmail.com";
        const passwordPlana = "Janm30194122"; // Contraseña segura inicial
        const rol = "admin";
        const genero = "Masculino";

        console.log("⏳ Encriptando contraseña...");
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(passwordPlana, salt);

        console.log("⏳ Insertando en la base de datos...");

        // Ejecutamos la consulta directa a MySQL
        await db.query(
            `INSERT INTO Usuarios (id, nombre_completo, email, password, rol, genero, estado) 
                VALUES (?, ?, ?, ?, ?, ?, 'activo')`,
            [id, nombre, email, hashedPassword, rol, genero]
        );

        console.log("✅ ¡Administrador creado con éxito!");
        console.log("-----------------------------------");
        console.log(`📧 Correo: ${email}`);
        console.log(`🔑 Contraseña: ${passwordPlana}`);
        console.log("-----------------------------------");
        console.log("Ya puedes borrar este archivo y entrar al sistema.");

        process.exit(0); // Cerramos el script
    } catch (error) {
        console.error("❌ Error al crear admin:", error);
        process.exit(1);
    }
};

crearPrimerAdmin();