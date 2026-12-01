const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']); // evita el error querySrv ECONNREFUSED

require('dotenv').config();
const { MongoClient, ServerApiVersion } = require('mongodb');
const { createApp } = require('./app');

const uri = process.env.MONGODB_URI;
const PORT = process.env.PORT || 3000;

if (!uri) {
  console.error('Falta MONGODB_URI en backend/.env');
  process.exit(1);
}

const client = new MongoClient(uri, {
  serverApi: { version: ServerApiVersion.v1, strict: true, deprecationErrors: true },
  serverSelectionTimeoutMS: 10000,
});

let coleccion = null;   // null mientras no haya conexión
let dbError = null;

async function conectar() {
  try {
    await client.connect();
    await client.db('admin').command({ ping: 1 });
    coleccion = client
      .db(process.env.DB_NAME || 'Pacial_appPendientes')
      .collection(process.env.COLLECTION_NAME || 'listapendientes');
    dbError = null;
    console.log('✔ Conectado a MongoDB Atlas');
  } catch (err) {
    dbError = err.message;
    console.error('✘ No se pudo conectar a MongoDB:', err.message);
    console.error('  Reintentando en 10 segundos…');
    setTimeout(conectar, 10000);
  }
}

// La API arranca SIEMPRE (así la app puede mostrar el motivo real si Mongo falla)
const app = createApp(() => coleccion, () => dbError);
app.listen(PORT, () => console.log(`API Lista Por Hacer en http://localhost:${PORT}/api  (prueba: /api/health)`));
conectar();

process.on('SIGINT', async () => { await client.close(); process.exit(0); });
