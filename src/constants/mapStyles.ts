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
    seaBg: '#081a2b', landBg: '#263746', reliefHigh: '#c4a66a', reliefStroke: '#b89253', reliefLabel: '#f0d18a',
    riverStroke: '#4fb4e8', riverSelectedStroke: '#91d9ff', riverHoverStroke: '#91d9ff',
    riverLabel: '#74c9f2', textPrimary: '#dce7f1', labelTextShadow: '0 1px 3px #020617',
    mapImageFilter: 'brightness(0.34) saturate(0.9)',
    reliefImageFilter: 'brightness(0.58) saturate(0.72)',
    countryImageFilter: 'brightness(0.46) saturate(0.72)',
    boundaryImageFilter: 'invert(0.62) brightness(1.18)',
    coastImageFilter: 'brightness(1.8) saturate(1.05)',
  },
};

export const PENINSULA_STYLE = { fillOpacity: 0.16, hoverOpacity: 0.28, selectedOpacity: 0.32, targetOpacity: 0.4, strokeWidth: 1.6, hoverStrokeWidth: 2.4, targetStrokeWidth: 3.5 } as const;

export const MAP_LABEL_FONT_SIZE = { regional: 7.5, feature: 10, challenge: 9 } as const;

export const RIVER_STYLE = {
  hitPadding: 5, defaultWidth: 2.1, tributaryWidth: 1.2, hoverWidth: 3.1, targetWidth: 4.5,
  hoverGlowWidth: 10, targetGlowWidth: 14, hoverGlowOpacity: 0.7, targetGlowOpacity: 0.85,
  hoverGlowStroke: '#38bdf8', targetStroke: '#f43f5e',
  feedbackCorrect: '#22c55e', feedbackIncorrect: '#ef4444', lineCap: 'round' as const,
} as const;

export const getRiverHitStrokeWidth = (zoomLevel: number): number =>
  RIVER_STYLE.hoverWidth + (2 * RIVER_STYLE.hitPadding) / zoomLevel;
