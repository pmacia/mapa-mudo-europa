export type MapTheme = 'clasico' | 'fisico_moderno' | 'nocturno';

export const MAP_THEME_STYLES: Record<MapTheme, {
  seaBg: string; landBg: string; reliefHigh: string; reliefStroke: string; reliefLabel: string;
  riverStroke: string; riverSelectedStroke: string; riverHoverStroke: string;
  riverLabel: string; textPrimary: string; labelTextShadow: string;
  mapImageFilter: string; reliefImageFilter: string; countryImageFilter: string;
  boundaryImageFilter: string; coastImageFilter: string;
}> = {
  clasico: {
    seaBg: '#e3edf0', landBg: '#e9ecdc', reliefHigh: '#d97706', reliefStroke: '#92400e', reliefLabel: '#78350f',
    riverStroke: '#0284c7', riverSelectedStroke: '#0284c7', riverHoverStroke: '#0369a1',
    riverLabel: '#0369a1', textPrimary: '#1e293b', labelTextShadow: '0 1px 2px #fff',
    mapImageFilter: 'none', reliefImageFilter: 'none', countryImageFilter: 'none',
    boundaryImageFilter: 'none', coastImageFilter: 'none',
  },
  fisico_moderno: {
    seaBg: '#dbeafe', landBg: '#e7f2dd', reliefHigh: '#ca8a04', reliefStroke: '#854d0e', reliefLabel: '#78350f',
    riverStroke: '#0284c7', riverSelectedStroke: '#0284c7', riverHoverStroke: '#075985',
    riverLabel: '#075985', textPrimary: '#0f172a', labelTextShadow: '0 1px 2px #fff',
    mapImageFilter: 'sepia(0.24) saturate(0.9) hue-rotate(18deg)',
    reliefImageFilter: 'sepia(0.12) saturate(0.95) hue-rotate(12deg)',
    countryImageFilter: 'sepia(0.18) saturate(0.9) hue-rotate(16deg)',
    boundaryImageFilter: 'none', coastImageFilter: 'none',
  },
  nocturno: {
    seaBg: '#09151e', landBg: '#20383e', reliefHigh: '#455e57', reliefStroke: '#6f8d7c', reliefLabel: '#fef08a',
    riverStroke: '#38bdf8', riverSelectedStroke: '#7dd3fc', riverHoverStroke: '#7dd3fc',
    riverLabel: '#38bdf8', textPrimary: '#f8fafc', labelTextShadow: '0 1px 3px #000',
    mapImageFilter: 'brightness(0.38) saturate(0.82)',
    reliefImageFilter: 'brightness(0.56) saturate(0.82)',
    countryImageFilter: 'brightness(0.48) saturate(0.82)',
    boundaryImageFilter: 'invert(0.58) brightness(1.2)',
    coastImageFilter: 'brightness(1.75) saturate(1.2)',
  },
};

export const MAP_LABEL_FONT_SIZE = { regional: 7.5, feature: 10, challenge: 9 } as const;

export const RIVER_STYLE = {
  hitPadding: 5, defaultWidth: 3.1, tributaryWidth: 2.2, hoverWidth: 4.1, targetWidth: 5.5,
  hoverGlowWidth: 10, targetGlowWidth: 14, hoverGlowOpacity: 0.7, targetGlowOpacity: 0.85,
  hoverGlowStroke: '#38bdf8', targetStroke: '#f43f5e',
  feedbackCorrect: '#22c55e', feedbackIncorrect: '#ef4444', lineCap: 'round' as const,
} as const;

export const getRiverHitStrokeWidth = (zoomLevel: number): number =>
  RIVER_STYLE.hoverWidth + (2 * RIVER_STYLE.hitPadding) / zoomLevel;
