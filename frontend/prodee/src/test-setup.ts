import { registerLocaleData } from '@angular/common';
import localeEsAr from '@angular/common/locales/es-AR';

// Las plantillas usan DatePipe con el locale es-AR. En la app real se registra
// en main.ts, pero las pruebas no arrancan por ese archivo.
registerLocaleData(localeEsAr, 'es-AR');
