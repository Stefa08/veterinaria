const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../db');
const { validar, manejarErrorDB, asyncH } = require('../utils');

const router = express.Router();
const SALT_ROUNDS = 10;

// POST /api/auth/register  -> 201 | 400 | 409
router.post('/register', asyncH(async (req, res) => {
  const { errores, datos } = validar(req.body, [
    { name: 'nombre', type: 'string', required: true, min: 2, max: 80 },
    { name: 'email', type: 'email', required: true },
    { name: 'password', type: 'string', required: true, min: 6, max: 72 },
  ]);
  if (errores.length) return res.status(400).json({ errores });

  try {
    const hash = await bcrypt.hash(datos.password, SALT_ROUNDS);
    const [r] = await pool.execute(
      'INSERT INTO usuarios (nombre, email, password_hash) VALUES (?, ?, ?)',
      [datos.nombre, datos.email, hash]
    );
    res.status(201).json({ id: r.insertId, nombre: datos.nombre, email: datos.email });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ese email ya está registrado' });
    if (!manejarErrorDB(err, res)) throw err;
  }
}));

// POST /api/auth/login  -> 200 | 400 | 401
router.post('/login', asyncH(async (req, res) => {
  const { errores, datos } = validar(req.body, [
    { name: 'email', type: 'email', required: true },
    { name: 'password', type: 'string', required: true, max: 72 },
  ]);
  if (errores.length) return res.status(400).json({ errores });

  const [rows] = await pool.execute(
    'SELECT id, nombre, email, password_hash FROM usuarios WHERE email = ?',
    [datos.email]
  );
  const usuario = rows[0];
  // Mismo mensaje si no existe el email o la clave es incorrecta (no revela cuál falló)
  const ok = usuario && (await bcrypt.compare(datos.password, usuario.password_hash));
  if (!ok) return res.status(401).json({ error: 'Email o contraseña incorrectos' });

  // Se regenera la sesión al iniciar sesión (evita fijación de sesión)
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'Error al crear la sesión' });
    req.session.userId = usuario.id;
    req.session.nombre = usuario.nombre;
    res.status(200).json({ id: usuario.id, nombre: usuario.nombre, email: usuario.email });
  });
}));

// POST /api/auth/logout  -> 200
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.status(200).json({ mensaje: 'Sesión cerrada' });
  });
});

// GET /api/auth/me  -> 200 | 401   (la interfaz lo usa para saber si hay sesión)
router.get('/me', (req, res) => {
  if (!req.session.userId) return res.status(401).json({ error: 'No autorizado: iniciá sesión para acceder' });
  res.status(200).json({ id: req.session.userId, nombre: req.session.nombre });
});

module.exports = router;
