import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Noticia, Noticias } from './noticias';

const RSS2JSON_URL = 'https://api.rss2json.com/v1/api.json';
const FEED_F1 = 'https://www.formula1.com/en/latest/all.xml';

function item(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Victoria de McLaren en Brasil',
    description: '<p>Resumen <strong>completo</strong> de la carrera.</p>',
    link: 'https://formula1.com/nota',
    pubDate: '2026-03-08T12:00:00Z',
    thumbnail: 'https://img.test/foto.jpg',
    ...overrides,
  };
}

function responder(
  http: HttpTestingController,
  items: Array<Record<string, unknown>>,
) {
  const peticion = http.expectOne(
    (req) =>
      req.url === RSS2JSON_URL && req.params.get('rss_url') === FEED_F1,
  );
  peticion.flush({ status: 'ok', feed: { title: 'F1' }, items });
}

describe('Noticias', () => {
  let noticias: Noticias;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    noticias = TestBed.inject(Noticias);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('mapea título, resumen sin HTML e imagen', () => {
    let resultado: Noticia[] = [];
    noticias.obtenerNoticias(0, 6).subscribe((n) => (resultado = n));

    responder(http, [item()]);

    expect(resultado).toHaveLength(1);
    expect(resultado[0].titulo).toBe('Victoria de McLaren en Brasil');
    expect(resultado[0].resumen).toBe('Resumen completo de la carrera.');
    expect(resultado[0].imagen).toBe('https://img.test/foto.jpg');
    expect(resultado[0].fuente).toBe('Formula 1');
    expect(resultado[0].url).toBe('https://formula1.com/nota');
    expect(resultado[0].id).toBe(1);
  });

  it('usa la fecha del feed en formato dd/mm/aaaa', () => {
    let fecha = '';
    noticias.obtenerNoticias(0, 6).subscribe((n) => (fecha = n[0].fecha));

    responder(http, [item()]);

    const esperada = new Date('2026-03-08T12:00:00Z').toLocaleDateString(
      'es-AR',
      { day: '2-digit', month: '2-digit', year: 'numeric' },
    );
    expect(fecha).toBe(esperada);
  });

  it('muestra "Reciente" cuando el feed no trae fecha', () => {
    let fecha = '';
    noticias.obtenerNoticias(0, 6).subscribe((n) => (fecha = n[0].fecha));

    responder(http, [item({ pubDate: null })]);

    expect(fecha).toBe('Reciente');
  });

  it('usa una imagen por defecto cuando no hay thumbnail', () => {
    let imagen = '';
    noticias.obtenerNoticias(0, 6).subscribe((n) => (imagen = n[0].imagen));

    responder(http, [item({ thumbnail: '' })]);

    expect(imagen).toContain('picsum.photos');
  });

  it('pagina los resultados con desde y cantidad', () => {
    const items = Array.from({ length: 8 }, (_, i) =>
      item({ title: `Noticia ${i + 1}` }),
    );

    let pagina: string[] = [];
    noticias
      .obtenerNoticias(3, 2)
      .subscribe((n) => (pagina = n.map((x) => x.titulo)));

    responder(http, items);

    expect(pagina).toEqual(['Noticia 4', 'Noticia 5']);
  });

  it('cachea el feed y no repite la petición HTTP', () => {
    noticias.obtenerNoticias(0, 2).subscribe();
    responder(http, [item()]);

    let segunda: string[] = [];
    noticias.obtenerNoticias(0, 2).subscribe((n) => (segunda = n.map((x) => x.titulo)));

    http.expectNone(RSS2JSON_URL);
    expect(segunda).toEqual(['Victoria de McLaren en Brasil']);
  });
});
