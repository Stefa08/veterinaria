require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');

const requireAuth = require('./middleware/auth');
const crearCrud = require('./routes/crud');
const authRoutes = require('./routes/auth');

const app = express();
app.use(express.json());

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-cambiar',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,          // JS del navegador no puede leer la cookie (mitiga XSS)
    sameSite: 'lax',         // mitiga CSRF
    maxAge: 1000 * 60 * 60 * 2, // 2 horas
  },
}));

// Interfaz web (archivos estáticos)
app.use(express.static(path.join(__dirname, '..', 'public')));

// ---- Rutas públicas: registro / login ----
app.use('/api/auth', authRoutes);

// ---- Rutas protegidas: requieren sesión iniciada ----
app.use('/api/especies', requireAuth, crearCrud({
  table: 'especies',
  alias: 'e',
  select: 'SELECT e.id, e.nombre FROM especies e',
  fields: [{ name: 'nombre', type: 'string', required: true, min: 2, max: 60 }],
}));

app.use('/api/duenios', requireAuth, crearCrud({
  table: 'duenios',
  alias: 'd',
  select: 'SELECT d.id, d.nombre, d.email, d.telefono FROM duenios d',
  fields: [
    { name: 'nombre', type: 'string', required: true, min: 2, max: 100 },
    { name: 'email', type: 'email', required: true },
    { name: 'telefono', type: 'string', max: 30 },
  ],
}));

app.use('/api/veterinarios', requireAuth, crearCrud({
  table: 'veterinarios',
  alias: 'v',
  select: 'SELECT v.id, v.nombre, v.matricula, v.especialidad FROM veterinarios v',
  fields: [
    { name: 'nombre', type: 'string', required: true, min: 2, max: 100 },
    { name: 'matricula', type: 'string', required: true, min: 3, max: 20 },
    { name: 'especialidad', type: 'string', max: 80 },
  ],
}));

app.use('/api/mascotas', requireAuth, crearCrud({
  table: 'mascotas',
  alias: 'm',
  select: `SELECT m.id, m.nombre, m.raza, m.anio_nacimiento, m.especie_id, m.duenio_id,
                  e.nombre AS especie, d.nombre AS duenio
           FROM mascotas m
           JOIN especies e ON e.id = m.especie_id
           JOIN duenios d ON d.id = m.duenio_id`,
  fields: [
    { name: 'nombre', type: 'string', required: true, min: 1, max: 80 },
    { name: 'raza', type: 'string', max: 80 },
    { name: 'anio_nacimiento', type: 'int', min: 1980, max: 2100 },
    { name: 'especie_id', type: 'id', required: true },
    { name: 'duenio_id', type: 'id', required: true },
  ],
}));

app.use('/api/turnos', requireAuth, crearCrud({
  table: 'turnos',
  alias: 't',
  select: `SELECT t.id, t.mascota_id, t.veterinario_id, t.fecha_hora, t.motivo, t.estado,
                  m.nombre AS mascota, v.nombre AS veterinario
           FROM turnos t
           JOIN mascotas m ON m.id = t.mascota_id
           JOIN veterinarios v ON v.id = t.veterinario_id`,
  fields: [
    { name: 'mascota_id', type: 'id', required: true },
    { name: 'veterinario_id', type: 'id', required: true },
    { name: 'fecha_hora', type: 'datetime', required: true },
    { name: 'motivo', type: 'string', required: true, min: 3, max: 200 },
    { name: 'estado', type: 'enum', required: true, values: ['pendiente', 'atendido', 'cancelado'] },
  ],
}));

// ---- 404 para rutas de API inexistentes ----
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// ---- Manejo de errores: JSON inválido -> 400, el resto -> 500 ----
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido' });
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Servidor en http://localhost:${PORT}`));
}

module.exports = app;
