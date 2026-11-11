// Punto de entrada de la función serverless de Vercel.
// Reexporta el handler de Angular SSR compilado en dist/Prode/server/server.mjs.
export default async function handler(req, res) {
  const { reqHandler } = await import('../dist/Prode/server/server.mjs');
  return reqHandler(req, res);
}
