-- Limpieza de datos de prueba del Prode F1.
-- Ejecutar UNA sola vez antes de invitar gente, en el SQL Editor de Supabase.
--
-- Borra:
--   - El prode de prueba "Prode Smoke Test" (código C4K4UN).
--   - Los usuarios prode_test1, prode_test2 y el admin inicial.
--
-- El admin se vuelve a crear automáticamente cuando arranca la API,
-- usando las variables ADMIN_USERNAME / ADMIN_EMAIL / ADMIN_PASSWORD de Vercel.

BEGIN;

-- Prode de prueba (si existe con otro creador).
DELETE FROM prodes
WHERE codigo_invitacion = 'C4K4UN';

-- Usuarios de prueba + admin inicial.
-- El borrado en cascada elimina membresías, pronósticos y prodes creados.
DELETE FROM usuarios
WHERE username IN ('prode_test1', 'prode_test2', 'admin')
   OR email IN (
     'prode_test1@example.com',
     'prode_test2@example.com',
     'admin@prode.local'
   );

COMMIT;

-- Verificación: deberían quedar 0 usuarios y 0 prodes.
SELECT (SELECT count(*) FROM usuarios) AS usuarios,
       (SELECT count(*) FROM prodes) AS prodes,
       (SELECT count(*) FROM prode_miembros) AS miembros,
       (SELECT count(*) FROM pronosticos) AS pronosticos;
