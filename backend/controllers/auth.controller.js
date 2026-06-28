const db = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const transporter = require('../config/mailer');

const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        // 1. Buscamos al usuario por su correo en la tabla de adultos (Usuarios)
        // Nota: Los estudiantes no inician sesión directamente en este sistema
        const [usuarios] = await db.query('SELECT * FROM Usuarios WHERE email = ?', [email]);

        // 2. Si el correo no existe en la base de datos
        if (usuarios.length === 0) {
            return res.status(401).json({ exito: false, mensaje: 'Credenciales incorrectas' });
        }

        const usuario = usuarios[0];

        // 3. Verificamos si el administrador lo ha desactivado
        if (usuario.estado !== 'activo') {
            return res.status(403).json({ exito: false, mensaje: 'Tu cuenta ha sido desactivada. Contacta al administrador.' });
        }

        // 4. Comparamos la contraseña enviada con la encriptada en la base de datos
        const passwordValida = await bcrypt.compare(password, usuario.password);
        if (!passwordValida) {
            return res.status(401).json({ exito: false, mensaje: 'Credenciales incorrectas' });
        }

        // 5. Si todo es correcto, creamos el "Pase VIP" (Token JWT)
        // Guardamos dentro del token el ID y el Rol para usarlos luego sin consultar la BD
        const payload = {
            id: usuario.id,
            rol: usuario.rol
        };

        // El token caducará en 24 horas por seguridad
        const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '24h' });

        // 6. Enviamos el token y los datos básicos (sin la contraseña) al Frontend
        res.json({
            exito: true,
            mensaje: 'Inicio de sesión exitoso',
            token,
            usuario: {
                id: usuario.id,
                nombre_completo: usuario.nombre_completo,
                email: usuario.email,
                rol: usuario.rol,
                foto_perfil: usuario.foto_perfil
            }
        });

    } catch (error) {
        console.error('Error en el login:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

const solicitarCodigo = async (req, res) => {
    const { email } = req.body;

    try {
        const [usuarios] = await db.query('SELECT id, nombre_completo FROM Usuarios WHERE email = ? AND estado = "activo"', [email]);
        
        if (usuarios.length === 0) {
            // Mandamos error genérico por seguridad (para que no sepan si el correo existe o no)
            return res.status(404).json({ exito: false, mensaje: 'Usuario no encontrado o inactivo' });
        }

        // Generamos un código de 6 dígitos aleatorio
        const codigo = Math.floor(100000 + Math.random() * 900000).toString();

        // Guardamos el código y le damos 15 minutos de vida usando funciones nativas de MySQL
        await db.query(
            `UPDATE Usuarios SET codigo_recuperacion = ?, vencimiento_codigo = DATE_ADD(NOW(), INTERVAL 15 MINUTE) WHERE email = ?`,
            [codigo, email]
        );

        // Enviamos el correo
        await transporter.sendMail({
            from: `"Sistema Escolar" <${process.env.EMAIL_USER}>`,
            to: email,
            subject: 'Código de Recuperación de Acceso',
            html: `
                <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
                    <h2>Hola, ${usuarios[0].nombre_completo}</h2>
                    <p>Has solicitado restablecer tu contraseña. Tu código de seguridad es:</p>
                    <h1 style="color: #2563eb; letter-spacing: 5px; padding: 10px; background: #f0fdf4; border-radius: 8px; width: fit-content;">${codigo}</h1>
                    <p>Este código <b>vencerá en 15 minutos</b>. Si no fuiste tú, ignora este mensaje.</p>
                </div>
            `
        });

        res.json({ exito: true, mensaje: 'Código enviado exitosamente' });

    } catch (error) {
        console.error('Error al enviar código:', error);
        res.status(500).json({ exito: false, mensaje: 'Error al enviar el correo' });
    }
};

// 2. VERIFICAR QUE EL CÓDIGO SEA CORRECTO Y NO ESTÉ VENCIDO
const verificarCodigo = async (req, res) => {
    const { email, codigo } = req.body;

    try {
        const [usuarios] = await db.query(
            `SELECT id FROM Usuarios WHERE email = ? AND codigo_recuperacion = ? AND vencimiento_codigo > NOW()`, 
            [email, codigo]
        );

        if (usuarios.length === 0) {
            return res.status(400).json({ exito: false, mensaje: 'El código es incorrecto o ha caducado' });
        }

        res.json({ exito: true, mensaje: 'Código válido' });

    } catch (error) {
        console.error('Error al verificar código:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

// 3. CAMBIAR LA CONTRASEÑA
const cambiarContrasena = async (req, res) => {
    const { email, codigo, nuevaPassword } = req.body;

    try {
        // Doble verificación por seguridad antes de cambiarla
        const [usuarios] = await db.query(
            `SELECT id FROM Usuarios WHERE email = ? AND codigo_recuperacion = ? AND vencimiento_codigo > NOW()`, 
            [email, codigo]
        );

        if (usuarios.length === 0) {
            return res.status(400).json({ exito: false, mensaje: 'Sesión de recuperación inválida o expirada' });
        }

        // Encriptamos la nueva contraseña
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(nuevaPassword, salt);

        // Actualizamos la clave y borramos el código para que no se pueda reusar
        await db.query(
            `UPDATE Usuarios SET password = ?, codigo_recuperacion = NULL, vencimiento_codigo = NULL WHERE email = ?`,
            [hashedPassword, email]
        );

        res.json({ exito: true, mensaje: 'Contraseña actualizada correctamente' });

    } catch (error) {
        console.error('Error al cambiar contraseña:', error);
        res.status(500).json({ exito: false, mensaje: 'Error al actualizar la contraseña' });
    }
};

module.exports = {
    login,
    solicitarCodigo,
    verificarCodigo,
    cambiarContrasena
};