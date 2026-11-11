import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const apiUrl = process.env.API_URL;

if (!apiUrl && process.env.VERCEL) {
  throw new Error(
    'Falta la variable de entorno API_URL en Vercel. ' +
      'Configurala con la URL pública de la API, por ejemplo: ' +
      'https://prode-api-xxxx.vercel.app/api',
  );
}

const urlFinal = (apiUrl ?? 'http://localhost:3000/api').replace(/\/+$/, '');

const contenido = `// Generado automáticamente por scripts/set-env.mjs durante el build.
// No editar a mano: los cambios se sobrescriben.
export const environment = {
  production: true,
  apiUrl: ${JSON.stringify(urlFinal)},
};
`;

const destino = join(root, 'src/environments/environment.prod.ts');
mkdirSync(dirname(destino), { recursive: true });
writeFileSync(destino, contenido, 'utf8');

console.log(`🌐 API_URL de producción: ${urlFinal}`);
