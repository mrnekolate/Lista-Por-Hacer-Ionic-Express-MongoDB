import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.app',
  appName: 'Lista Por Hacer',
  webDir: 'www',
  // Necesario mientras la API corra por http (desarrollo). Si despliegas
  // la API con https, puedes eliminar este bloque "server".
  server: {
    androidScheme: 'http',
    cleartext: true
  }
};

export default config;
