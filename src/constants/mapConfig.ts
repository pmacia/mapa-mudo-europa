/**
 * Configuración centralizada del zoom y la navegación del mapa europeo.
 * Elimina números mágicos y facilita el ajuste de la escala inicial y la interacción.
 */

export const MAP_CONFIG = {
  FRAME: {
    EUROPE: { x: 205.327, y: 0, width: 789.346, height: 675 },
    FIT_INSET: 16,
    PHONE: { SHORT_SIDE_LIMIT: 600, LANDSCAPE_WIDTH_LIMIT: 1024 },
    VERTICAL_CENTER: {
      LANDSCAPE: 0.5,
      PHONE_PORTRAIT_EXPLORE: 0.35, // Fracción de la altura antes de aplicar el zoom
      PORTRAIT_TIMED_MIN: 0.42,
      PORTRAIT_OTHER: { MIN_ASPECT: 0.45, MAX_ASPECT: 0.75, MIN_CENTER: 0.17, MAX_CENTER: 0.28 },
    },
  },
  ZOOM: {
    INITIAL: 1.0, // Aprovecha el encuadre calculado para cada pantalla
    PHONE_INITIAL: 1.2,
    MIN: 0.5,      // Límite mínimo de zoom (alejamiento máximo)
    MAX: 4.0,      // Límite máximo de zoom (acercamiento máximo)
    STEP: 0.16,    // Incremento o decremento por cada pulsación en los botones +/-
  },
  LABELS: {
    DEFAULT_SCALE: 1,
    PHONE_SCALE: 2,
  },
} as const;

/**
 * Marco de coordenadas normalizado del SVG de Europa al lienzo interactivo.
 */
export const EUROPE_MAP_FRAME = MAP_CONFIG.FRAME.EUROPE;

export const EUROPE_MAP_ASSETS = {
  background: `${import.meta.env.BASE_URL}europe-background.svg`,
  relief: `${import.meta.env.BASE_URL}europe-relief.svg`,
  borders: `${import.meta.env.BASE_URL}europe-country-borders.svg`,
  countries: `${import.meta.env.BASE_URL}europe-countries.svg`,
  coast: `${import.meta.env.BASE_URL}europe-coast-overlay.svg`,
} as const;

/**
 * Constantes directas para facilitar su importación y uso en componentes.
 */
export const DEFAULT_MAP_ZOOM: number = MAP_CONFIG.ZOOM.INITIAL;
export const PHONE_MAP_ZOOM: number = MAP_CONFIG.ZOOM.PHONE_INITIAL;
export const MIN_MAP_ZOOM: number = MAP_CONFIG.ZOOM.MIN;
export const MAX_MAP_ZOOM: number = MAP_CONFIG.ZOOM.MAX;
export const ZOOM_STEP: number = MAP_CONFIG.ZOOM.STEP;
