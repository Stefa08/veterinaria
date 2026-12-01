// Utilidades compartidas: validación de datos y traducción de errores de MySQL a HTTP.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ¿Es un id válido (entero positivo)?
function esId(valor) {
  return /^[1-9]\d{0,9}$/.test(String(valor));
}

/**
 * Valida el body contra una lista de campos.
 * Cada campo: { name, type: 'string'|'email'|'int'|'id', required, min, max }
 * Devuelve { errores: [...], datos: {...} } con los valores ya limpios.
 */
function validar(body, campos) {
  const errores = [];
  const datos = {};
  const origen = body && typeof body === 'object' ? body : {};

  for (const c of campos) {
    let v = origen[c.name];
    const vacio = v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

    if (vacio) {
      if (c.required) errores.push(`El campo "${c.name}" es obligatorio`);
      else datos[c.name] = null;
      continue;
    }

    switch (c.type) {
      case 'string': {
        if (typeof v !== 'string') { errores.push(`"${c.name}" debe ser texto`); break; }
        v = v.trim();
        if (c.min && v.length < c.min) errores.push(`"${c.name}" debe tener al menos ${c.min} caracteres`);
        else if (c.max && v.length > c.max) errores.push(`"${c.name}" admite hasta ${c.max} caracteres`);
        else datos[c.name] = v;
        break;
      }
      case 'email': {
        v = String(v).trim().toLowerCase();
        if (!EMAIL_RE.test(v) || v.length > 120) errores.push(`"${c.name}" no es un email válido`);
        else datos[c.name] = v;
        break;
      }
      case 'int': {
        const n = Number(v);
        if (!Number.isInteger(n)) errores.push(`"${c.name}" debe ser un número entero`);
        else if (c.min !== undefined && n < c.min) errores.push(`"${c.name}" debe ser >= ${c.min}`);
        else if (c.max !== undefined && n > c.max) errores.push(`"${c.name}" debe ser <= ${c.max}`);
        else datos[c.name] = n;
        break;
      }
      case 'enum': {
        if (!c.values.includes(v)) errores.push(`"${c.name}" debe ser uno de: ${c.values.join(', ')}`);
        else datos[c.name] = v;
        break;
      }
      case 'datetime': {
        // Acepta 'YYYY-MM-DD HH:MM' o con 'T'; se normaliza al formato de MySQL
        const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2})?$/.exec(String(v).trim());
        const fecha = m && new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00`);
        if (!m || Number.isNaN(fecha.getTime()) || Number(m[4]) > 23 || Number(m[5]) > 59
            || fecha.getDate() !== Number(m[3])) {
          errores.push(`"${c.name}" debe ser una fecha y hora válidas (AAAA-MM-DD HH:MM)`);
        } else datos[c.name] = `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}:00`;
        break;
      }
      case 'id': {
        if (!esId(v)) errores.push(`"${c.name}" debe ser un id válido (entero positivo)`);
        else datos[c.name] = Number(v);
        break;
      }
    }
  }
  return { errores, datos };
}

// Convierte errores conocidos de MySQL en respuestas HTTP. Devuelve true si lo manejó.
function manejarErrorDB(err, res) {
  switch (err.code) {
    case 'ER_DUP_ENTRY':
      res.status(409).json({ error: 'Ya existe un registro con ese valor único (email, matrícula, nombre, turno ocupado...)' });
      return true;
    case 'ER_NO_REFERENCED_ROW_2':
      res.status(400).json({ error: 'Se hace referencia a un registro que no existe (clave foránea inválida)' });
      return true;
    case 'ER_ROW_IS_REFERENCED_2':
      res.status(409).json({ error: 'No se puede eliminar: hay registros que dependen de este' });
      return true;
    default:
      return false;
  }
}

// Envuelve handlers async para que los errores lleguen al middleware de errores (500).
const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { esId, validar, manejarErrorDB, asyncH };
