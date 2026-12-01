const express = require('express');
const pool = require('../db');
const { esId, validar, manejarErrorDB, asyncH } = require('../utils');

/**
 * Fábrica de CRUDs. Genera las 5 rutas REST de una entidad a partir de su configuración:
 *   GET    /        listado            -> 200
 *   GET    /:id     detalle            -> 200 | 400 | 404
 *   POST   /        alta               -> 201 | 400 | 409
 *   PUT    /:id     modificación       -> 200 | 400 | 404 | 409
 *   DELETE /:id     baja               -> 200 | 400 | 404 | 409
 *
 * config = {
 *   table:   nombre de la tabla,
 *   alias:   alias de la tabla en el SELECT,
 *   select:  SELECT base (puede tener JOINs) SIN where/order,
 *   fields:  [{ name, type, required, min, max }]  (se usan para validar y para INSERT/UPDATE)
 * }
 * Todas las consultas son parametrizadas (?) -> sin riesgo de SQL Injection.
 */
function crearCrud(config) {
  const { table, alias, select, fields } = config;
  const router = express.Router();
  const nombres = fields.map((f) => f.name);

  const buscarUno = async (id) => {
    const [rows] = await pool.execute(`${select} WHERE ${alias}.id = ?`, [id]);
    return rows[0];
  };

  // Valida el :id de la URL antes de llegar a los handlers
  router.param('id', (req, res, next, id) => {
    if (!esId(id)) return res.status(400).json({ error: 'El id debe ser un entero positivo' });
    next();
  });

  // LISTADO
  router.get('/', asyncH(async (req, res) => {
    const [rows] = await pool.query(`${select} ORDER BY ${alias}.id DESC`);
    res.status(200).json(rows);
  }));

  // DETALLE
  router.get('/:id', asyncH(async (req, res) => {
    const fila = await buscarUno(req.params.id);
    if (!fila) return res.status(404).json({ error: 'Registro no encontrado' });
    res.status(200).json(fila);
  }));

  // ALTA
  router.post('/', asyncH(async (req, res) => {
    const { errores, datos } = validar(req.body, fields);
    if (errores.length) return res.status(400).json({ errores });
    try {
      const marcas = nombres.map(() => '?').join(', ');
      const [r] = await pool.execute(
        `INSERT INTO ${table} (${nombres.join(', ')}) VALUES (${marcas})`,
        nombres.map((n) => datos[n])
      );
      res.status(201).json(await buscarUno(r.insertId));
    } catch (err) {
      if (!manejarErrorDB(err, res)) throw err;
    }
  }));

  // MODIFICACIÓN
  router.put('/:id', asyncH(async (req, res) => {
    const { errores, datos } = validar(req.body, fields);
    if (errores.length) return res.status(400).json({ errores });
    try {
      const sets = nombres.map((n) => `${n} = ?`).join(', ');
      const [r] = await pool.execute(
        `UPDATE ${table} SET ${sets} WHERE id = ?`,
        [...nombres.map((n) => datos[n]), req.params.id]
      );
      if (r.affectedRows === 0) return res.status(404).json({ error: 'Registro no encontrado' });
      res.status(200).json(await buscarUno(req.params.id));
    } catch (err) {
      if (!manejarErrorDB(err, res)) throw err;
    }
  }));

  // BAJA
  router.delete('/:id', asyncH(async (req, res) => {
    try {
      const [r] = await pool.execute(`DELETE FROM ${table} WHERE id = ?`, [req.params.id]);
      if (r.affectedRows === 0) return res.status(404).json({ error: 'Registro no encontrado' });
      res.status(200).json({ mensaje: 'Registro eliminado' });
    } catch (err) {
      if (!manejarErrorDB(err, res)) throw err;
    }
  }));

  return router;
}

module.exports = crearCrud;
