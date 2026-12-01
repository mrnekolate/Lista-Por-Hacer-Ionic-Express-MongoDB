const test = require('node:test');
const assert = require('node:assert');
const { ObjectId } = require('mongodb');
const { createApp } = require('../src/app');

// Colección falsa en memoria que imita los métodos de MongoDB usados por la API.
function fakeCollection() {
  const docs = [];
  return {
    find: () => ({ sort: () => ({ toArray: async () => [...docs].sort((a, b) => a.createdAt - b.createdAt) }) }),
    insertOne: async (d) => { const _id = new ObjectId(); docs.push({ ...d, _id }); return { insertedId: _id }; },
    findOneAndUpdate: async (f, u) => {
      const d = docs.find((x) => x._id.equals(f._id));
      if (!d) return null;
      Object.assign(d, u.$set);
      return { ...d };
    },
    deleteOne: async (f) => {
      const i = docs.findIndex((x) => x._id.equals(f._id));
      if (i >= 0) docs.splice(i, 1);
      return { deletedCount: i >= 0 ? 1 : 0 };
    },
  };
}

test('CRUD completo', async (t) => {
  const server = createApp(fakeCollection()).listen(0);
  const base = `http://localhost:${server.address().port}/api`;
  t.after(() => server.close());
  const call = (path, method = 'GET', body) =>
    fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });

  // CREATE
  let r = await call('/tasks', 'POST', { title: '  Comprar pan ' });
  assert.equal(r.status, 201);
  const t1 = await r.json();
  assert.equal(t1.title, 'Comprar pan');
  assert.equal(t1.done, false);
  assert.ok(t1.id);

  r = await call('/tasks', 'POST', { title: '   ' });
  assert.equal(r.status, 400);

  // READ
  r = await call('/tasks');
  assert.deepEqual((await r.json()).map((x) => x.id), [t1.id]);

  // UPDATE
  r = await call(`/tasks/${t1.id}`, 'PUT', { done: true });
  assert.equal((await r.json()).done, true);
  r = await call(`/tasks/${t1.id}`, 'PUT', { title: 'Comprar leche' });
  const upd = await r.json();
  assert.equal(upd.title, 'Comprar leche');
  assert.equal(upd.done, true);

  assert.equal((await call('/tasks/abc', 'PUT', { done: true })).status, 400);
  assert.equal((await call(`/tasks/${new ObjectId()}`, 'PUT', { done: true })).status, 404);
  assert.equal((await call(`/tasks/${t1.id}`, 'PUT', {})).status, 400);

  // DELETE
  assert.equal((await call(`/tasks/${t1.id}`, 'DELETE')).status, 204);
  assert.equal((await call(`/tasks/${t1.id}`, 'DELETE')).status, 404);
  assert.deepEqual(await (await call('/tasks')).json(), []);
});
