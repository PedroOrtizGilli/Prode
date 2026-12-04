import { registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';

// Las plantillas usan DatePipe con el locale es-AR. En la app real se registra
// en main.ts, pero las pruebas no arrancan por ese archivo.
registerLocaleData(localeEsAr, 'es-AR');

// Node 25+ define un `localStorage` nativo que queda en `undefined` sin
// `--localstorage-file`. Vitest con jsdom no lo pisa y las pruebas que usan
// almacenamiento fallan. Lo enlazamos al storage del DOM cuando existe.
const ventana =
  (globalThis as { jsdom?: { window?: Window } }).jsdom?.window ??
  (typeof window !== 'undefined' ? window : undefined);

if (ventana) {
  if (!globalThis.localStorage) {
    Object.defineProperty(globalThis, 'localStorage', {
      value: ventana.localStorage,
      configurable: true,
      writable: true,
    });
  }

  if (!globalThis.sessionStorage) {
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: ventana.sessionStorage,
      configurable: true,
      writable: true,
    });
  }
}
