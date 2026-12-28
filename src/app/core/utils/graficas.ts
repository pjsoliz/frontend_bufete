import { Chart, ChartConfiguration, registerables } from 'chart.js';

Chart.register(...registerables);

/** Tonos con nombre: la semántica (éxito, peligro, alerta) solo se usa para estados con ese significado. */
export type TonoGrafica = 'marino' | 'dorado' | 'acero' | 'pizarra' | 'acero-claro' | 'dorado-claro' | 'exito' | 'peligro' | 'alerta';

export type TipoGrafica = 'barras' | 'barras-horizontales' | 'barras-apiladas' | 'lineas' | 'dona' | 'pastel';

export interface SerieGrafica {
  nombre: string;
  datos: number[];
  /** Tono de toda la serie. Si falta, se toma de la paleta por posición. */
  tono?: TonoGrafica;
  /** Tono por punto (barras, dona, pastel). Si falta un punto, se toma de la paleta por posición. */
  tonosPuntos?: (TonoGrafica | undefined)[];
}

export interface PaletaGraficas {
  serie: string[];
  tonos: Record<TonoGrafica, string>;
  texto: string;
  textoSuave: string;
  rejilla: string;
  superficie: string;
  tooltipFondo: string;
  tooltipTexto: string;
  tooltipBorde: string;
}

const ORDEN_SERIE: TonoGrafica[] = ['marino', 'dorado', 'acero', 'pizarra', 'acero-claro', 'dorado-claro'];

/** Lee las variables CSS del tema activo (claro u oscuro). Llamar de nuevo al cambiar de tema. */
export function leerPaleta(): PaletaGraficas {
  const estilos = getComputedStyle(document.documentElement);
  const v = (nombre: string): string => estilos.getPropertyValue(nombre).trim();
  const tonos: Record<TonoGrafica, string> = {
    'marino': v('--grafica-marino'),
    'dorado': v('--grafica-dorado'),
    'acero': v('--grafica-acero'),
    'pizarra': v('--grafica-pizarra'),
    'acero-claro': v('--grafica-acero-claro'),
    'dorado-claro': v('--grafica-dorado-claro'),
    'exito': v('--grafica-exito'),
    'peligro': v('--grafica-peligro'),
    'alerta': v('--grafica-alerta')
  };
  return {
    serie: ORDEN_SERIE.map(t => tonos[t]),
    tonos,
    texto: v('--color-texto-principal'),
    textoSuave: v('--color-texto-secundario'),
    rejilla: v('--color-borde'),
    superficie: v('--color-superficie'),
    tooltipFondo: v('--color-superficie-elevada') || v('--color-superficie'),
    tooltipTexto: v('--color-texto-principal'),
    tooltipBorde: v('--color-acento-dorado-border')
  };
}

/** Avisa cuando cambia el atributo `data-theme` del documento. Devuelve la función que deja de observar. */
export function observarTema(alCambiar: () => void): () => void {
  const observador = new MutationObserver(alCambiar);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observador.disconnect();
}

function colorDe(paleta: PaletaGraficas, serie: SerieGrafica, indice: number): string {
  if (serie.tono) return paleta.tonos[serie.tono];
  return paleta.serie[indice % paleta.serie.length];
}

function coloresPuntos(paleta: PaletaGraficas, serie: SerieGrafica): string[] {
  return serie.datos.map((_, i) => {
    const tono = serie.tonosPuntos?.[i];
    return tono ? paleta.tonos[tono] : paleta.serie[i % paleta.serie.length];
  });
}

function tooltip(paleta: PaletaGraficas) {
  return {
    backgroundColor: paleta.tooltipFondo,
    titleColor: paleta.tooltipTexto,
    bodyColor: paleta.tooltipTexto,
    borderColor: paleta.tooltipBorde,
    borderWidth: 1,
    padding: 10,
    cornerRadius: 8,
    boxPadding: 4
  };
}

function leyenda(paleta: PaletaGraficas, visible: boolean) {
  return {
    display: visible,
    position: 'bottom' as const,
    labels: { padding: 14, font: { size: 12, weight: 500 as const }, color: paleta.textoSuave, usePointStyle: true, pointStyle: 'circle' as const }
  };
}

function ejes(paleta: PaletaGraficas, horizontal: boolean, apilado: boolean) {
  const base = { ticks: { color: paleta.textoSuave, font: { size: 11 } }, border: { display: false } };
  const valor = { ...base, ticks: { ...base.ticks, precision: 0 }, beginAtZero: true, grid: { color: paleta.rejilla }, stacked: apilado };
  const categoria = { ...base, grid: { display: false }, stacked: apilado };
  return horizontal ? { x: valor, y: categoria } : { x: categoria, y: valor };
}

function porcentaje(valores: number[]) {
  return (contexto: { label?: string; parsed?: number }): string => {
    const valor = contexto.parsed ?? 0;
    const total = valores.reduce((a, b) => a + b, 0);
    const pct = total > 0 ? ((valor / total) * 100).toFixed(1) : '0';
    return `${contexto.label}: ${valor} (${pct}%)`;
  };
}

/** Configuración completa de Chart.js con la paleta del tema. Un único lugar para el estilo de todas las gráficas. */
export function construirGrafica(tipo: TipoGrafica, etiquetas: string[], series: SerieGrafica[], paleta: PaletaGraficas): ChartConfiguration {
  if (tipo === 'dona') {
    const datos = series[0]?.datos ?? [];
    return {
      type: 'doughnut',
      data: { labels: etiquetas, datasets: [{ data: datos, backgroundColor: series[0] ? coloresPuntos(paleta, series[0]) : [], borderWidth: 2, borderColor: paleta.superficie }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: leyenda(paleta, true), tooltip: { ...tooltip(paleta), callbacks: { label: porcentaje(datos) } } }
      }
    };
  }

  if (tipo === 'pastel') {
    const datos = series[0]?.datos ?? [];
    return {
      type: 'pie',
      data: { labels: etiquetas, datasets: [{ data: datos, backgroundColor: series[0] ? coloresPuntos(paleta, series[0]) : [], borderWidth: 2, borderColor: paleta.superficie }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: leyenda(paleta, true), tooltip: { ...tooltip(paleta), callbacks: { label: porcentaje(datos) } } }
      }
    };
  }

  if (tipo === 'lineas') {
    return {
      type: 'line',
      data: {
        labels: etiquetas,
        datasets: series.map((s, i) => {
          const color = colorDe(paleta, s, i);
          return { label: s.nombre, data: s.datos, borderColor: color, backgroundColor: color, tension: 0.3, borderWidth: 2, pointRadius: 3, pointBackgroundColor: paleta.superficie, pointBorderColor: color };
        })
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: leyenda(paleta, series.length > 1), tooltip: tooltip(paleta) }, scales: ejes(paleta, false, false) }
    };
  }

  const horizontal = tipo === 'barras-horizontales';
  const apilado = tipo === 'barras-apiladas';
  const unaSerie = series.length === 1;
  return {
    type: 'bar',
    data: {
      labels: etiquetas,
      datasets: series.map((s, i) => ({
        label: s.nombre,
        data: s.datos,
        backgroundColor: unaSerie && !s.tono ? coloresPuntos(paleta, s) : colorDe(paleta, s, i),
        borderRadius: apilado ? 4 : 6,
        maxBarThickness: 40
      }))
    },
    options: {
      responsive: true, maintainAspectRatio: false, indexAxis: horizontal ? 'y' : 'x',
      plugins: { legend: leyenda(paleta, series.length > 1), tooltip: tooltip(paleta) },
      scales: ejes(paleta, horizontal, apilado)
    }
  };
}

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** «2026-03» -> «Mar 26». */
export function etiquetaMes(mes: string): string {
  const [anio, numero] = mes.split('-').map(Number);
  return `${MESES_CORTOS[(numero || 1) - 1]} ${String(anio).slice(2)}`;
}
