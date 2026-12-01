const express = require('express');
const cors = require('cors');
const { ObjectId } = require('mongodb');

/**
 * Crea la app Express.
 * @param coleccionOrGetter  colección de MongoDB, o una función que la devuelve (null si aún no hay conexión)
 * @param getDbError         función opcional que devuelve el último error de conexión a Mongo
 */
function createApp(coleccionOrGetter, getDbError = () => null) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const getCol = typeof coleccionOrGetter === 'function' ? coleccionOrGetter : () => coleccionOrGetter;

  const toTask = (doc) => ({
    id: doc._id.toString(),
    title: doc.title,
    done: doc.done,
    createdAt: doc.createdAt,
  });

  const validId = (id) => ObjectId.isValid(id) && String(new ObjectId(id)) === id;

  // Diagnóstico: abre http://localhost:3000/api/health en el navegador
  app.get('/api/health', (_req, res) => {
    const conectado = !!getCol();
    res.json({ api: 'ok', mongo: conectado ? 'conectado' : 'SIN CONEXIÓN', error: conectado ? null : getDbError() });
  });

  // Si Mongo no está conectado, responde 503 con el motivo real
  app.use('/api/tasks', (req, res, next) => {
    const col = getCol();
    if (!col) {
      return res.status(503).json({
        error: 'La API no está conectada a MongoDB',
        detail: getDbError() || 'Conectando…',
      });
    }
    req.col = col;
    next();
  });

  // READ
  app.get('/api/tasks', async (req, res, next) => {
    try {
      const docs = await req.col.find({}).sort({ createdAt: 1 }).toArray();
      res.json(docs.map(toTask));
    } catch (e) { next(e); }
  });

  // CREATE
  app.post('/api/tasks', async (req, res, next) => {
    try {
      const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
      if (!title) return res.status(400).json({ error: 'El título es obligatorio' });

      const doc = { title, done: false, createdAt: new Date() };
      const result = await req.col.insertOne(doc);
      res.status(201).json(toTask({ ...doc, _id: result.insertedId }));
    } catch (e) { next(e); }
  });

  // UPDATE
  app.put('/api/tasks/:id', async (req, res, next) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: 'ID inválido' });

      const cambios = {};
      if (req.body.title !== undefined) {
        const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
        if (!title) return res.status(400).json({ error: 'El título no puede estar vacío' });
        cambios.title = title;
      }
      if (req.body.done !== undefined) {
        if (typeof req.body.done !== 'boolean') {
          return res.status(400).json({ error: '"done" debe ser true o false' });
        }
        cambios.done = req.body.done;
      }
      if (Object.keys(cambios).length === 0) {
        return res.status(400).json({ error: 'No hay campos para actualizar' });
      }

      const doc = await req.col.findOneAndUpdate(
        { _id: new ObjectId(req.params.id) },
        { $set: cambios },
        { returnDocument: 'after' }
      );
      if (!doc) return res.status(404).json({ error: 'Tarea no encontrada' });
      res.json(toTask(doc));
    } catch (e) { next(e); }
  });

  // DELETE
  app.delete('/api/tasks/:id', async (req, res, next) => {
    try {
      if (!validId(req.params.id)) return res.status(400).json({ error: 'ID inválido' });
      const result = await req.col.deleteOne({ _id: new ObjectId(req.params.id) });
      if (result.deletedCount === 0) return res.status(404).json({ error: 'Tarea no encontrada' });
      res.status(204).end();
    } catch (e) { next(e); }
  });

  // Errores de Mongo u otros: se muestran en la consola de la API y se devuelve el motivo
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    console.error(`[${req.method} ${req.originalUrl}]`, err.message);
    res.status(500).json({ error: 'Error al operar con MongoDB', detail: err.message });
  });

  return app;
}

module.exports = { createApp };
