// Protege rutas: solo deja pasar si hay una sesión iniciada.
function requireAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.status(401).json({ error: 'No autorizado: iniciá sesión para acceder' });
}

module.exports = requireAuth;
