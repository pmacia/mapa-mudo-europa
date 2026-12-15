import React, { useState, useRef, useMemo, useEffect } from 'react';
import { GeoElement, CategoryType } from '../../types/geography';
import { EUROPE_MAP_FRAME } from '../../data/europeMapConfig';
import { CompassRose } from './CompassRose';
import { ZoomIn, ZoomOut, RotateCcw, Pencil } from 'lucide-react';
import { VectorEditOverlay } from './VectorEditOverlay';
import { DEFAULT_MAP_ZOOM, MIN_MAP_ZOOM, MAX_MAP_ZOOM, ZOOM_STEP } from '../../constants/mapConfig';

// Geographic coordinates remain unchanged. Only the displayed selector may move.
// The layout uses every feature, so toggling layers never moves another selector.
export const MIN_SELECTOR_DISTANCE = 36;
export const SELECTOR_HIT_RADIUS = 12;
export function getSeparatedMarkerPositions(elements: readonly GeoElement[]): Record<string, { x: number; y: number }> {
  const result: Record<string, { x: number; y: number }> = {};
  const placed: { x: number; y: number }[] = [];
  const ordered = elements.filter(e => e.svgType === 'point').sort((a, b) =>
    Number(b.category === 'picos') - Number(a.category === 'picos') || a.id.localeCompare(b.id));
  const available = (x: number, y: number) => x >= 16 && x <= 1184 && y >= 16 && y <= 659
    && placed.every(p => Math.hypot(x - p.x, y - p.y) >= MIN_SELECTOR_DISTANCE);
  for (const elem of ordered) {
    let position: { x: number; y: number } | undefined;
    // Search nearest concentric rings rather than modifying the geographic data.
    for (let radius = 0; !position && radius <= 1400; radius += 2) {
      const steps = Math.max(1, Math.ceil(2 * Math.PI * radius / 3));
      for (let step = 0; step < steps; step++) {
        const angle = -Math.PI / 2 + 2 * Math.PI * step / steps;
        const x = elem.mapX + radius * Math.cos(angle);
        const y = elem.mapY + radius * Math.sin(angle);
        if (available(x, y)) { position = { x, y }; break; }
      }
    }
    if (!position) throw new Error(`No hay espacio para el selector ${elem.id}`);
    result[elem.id] = position;
    placed.push(position);
  }
  return result;
}

export interface MapLayers {
  rios: boolean;
  afluentes: boolean;
  montanas: boolean;
  picos: boolean;
  costas: boolean;
  mares: boolean;
  islas: boolean;
  unidades_relieve: boolean;
  showLabels: boolean;
  labelsByCategory?: Partial<Record<CategoryType, boolean>>;
  showCommunities?: boolean;
  showProvinces?: boolean;
}

export type MapTheme = 'clasico' | 'fisico_moderno' | 'nocturno';

interface SpainMapProps {
  controlsHidden?: boolean;
  elements: GeoElement[];
  layers: MapLayers;
  theme: MapTheme;
  selectedElement: GeoElement | null;
  onSelectElement: (element: GeoElement) => void;
  // Challenge props:
  targetHighlightId?: string | null;
  feedbackElementId?: string | null;
  feedbackStatus?: 'correct' | 'wrong' | null;
  onElementClick?: (element: GeoElement) => void;
  onElementHover?: (element: GeoElement) => void;
  visitedAtlasIds?: string[];
  atlasStampUnlocked?: boolean;
  onOpenStampModal?: () => void;
  currentMode?: string;
  isInteractive?: boolean;
  blankMode?: boolean; // When true, labels and hints are strictly hidden (authentic mapa mudo)
  // Vector Editor props:
  isVectorEditMode?: boolean;
  onToggleVectorEditMode?: () => void;
  editingElement?: GeoElement | null;
  onUpdateElementGeometry?: (updated: Partial<GeoElement>) => void;
}

export const SpainMap: React.FC<SpainMapProps> = ({
  controlsHidden = false,
  elements,
  layers,
  theme,
  selectedElement,
  onSelectElement,
  targetHighlightId,
  feedbackElementId,
  feedbackStatus,
  onElementClick,
  onElementHover,
  visitedAtlasIds,
  atlasStampUnlocked,
  onOpenStampModal,
  currentMode = 'explorar',
  isInteractive = true,
  blankMode = false,
  isVectorEditMode = false,
  onToggleVectorEditMode,
  editingElement,
  onUpdateElementGeometry,
}) => {
  const [hoveredElement, setHoveredElement] = useState<GeoElement | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(DEFAULT_MAP_ZOOM);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const panGesture = useRef<{ pointerId: number; x: number; y: number; panX: number; panY: number } | null>(null);
  const touchPointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchGesture = useRef<{
    distance: number; zoom: number; x: number; y: number;
    centerX: number; centerY: number; panX: number; panY: number;
  } | null>(null);
  const didPan = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const svgElementRef = useRef<SVGSVGElement | null>(null);

  const markerPositions = useMemo(() => getSeparatedMarkerPositions(elements), [elements]);

  // The base framing depends only on the viewport and the mainland geometry, never on overlays.
  const [frame, setFrame] = useState({ x: 0, y: 0, width: 1200, height: 675, scale: 1 });
  useEffect(() => {
    const container = containerRef.current;
    const bounds = EUROPE_MAP_FRAME;
    const sourceScale = 1;
    const fit = (width: number, height: number) => {
      if (width <= 32 || height <= 32) return;
      const scale = Math.min((width - 32) / (bounds.width * sourceScale), (height - 32) / (bounds.height * sourceScale));
      const viewWidth = width / scale;
      const viewHeight = height / scale;
      const centerX = (bounds.x + bounds.width / 2) * sourceScale;
      const centerY = (bounds.y + bounds.height / 2) * sourceScale;
      // In portrait: contrarreloj keeps its perfect height (0.42),
      // while other modes (explorar, ubicar, quiz) align higher up (0.17 - 0.28 according to device).
      const isPortrait = width < height;
      const portraitOtherModesCenter = Math.max(0.17, Math.min(0.28, 0.17 + (Math.max(0.45, Math.min(0.75, width / height)) - 0.45) / 0.30 * 0.11));
      const verticalCenter = isPortrait
        ? (currentMode === 'contrarreloj'
            ? Math.max(.42, (bounds.height * sourceScale * scale / 2 + 16) / height)
            : portraitOtherModesCenter)
        : .5;
      setFrame({ x: centerX - viewWidth / 2, y: centerY - viewHeight * verticalCenter,
        width: viewWidth, height: viewHeight, scale });
    };
    const initial = container.getBoundingClientRect();
    fit(initial.width, initial.height);
    const observer = new ResizeObserver(([entry]) => fit(entry.contentRect.width, entry.contentRect.height));
    observer.observe(container);
    return () => observer.disconnect();
  }, [currentMode]);
  useEffect(() => {
    setZoomLevel(DEFAULT_MAP_ZOOM);
    setPanOffset({ x: 0, y: 0 });
    panGesture.current = null;
    touchPointers.current.clear();
    pinchGesture.current = null;
    didPan.current = false;
    setIsDragging(false);
  }, [currentMode, isVectorEditMode]);
  const viewWidth = frame.width / zoomLevel;
  const viewHeight = frame.height / zoomLevel;
  const viewX = frame.x + (frame.width - viewWidth) / 2 - panOffset.x / (frame.scale * zoomLevel);
  const viewY = frame.y + (frame.height - viewHeight) / 2 - panOffset.y / (frame.scale * zoomLevel);

  // Theme styling definitions
  const themeStyles = {
    clasico: {
      seaBg: '#e3edf0',
      coastShadow: '#87cdde',
      landBg: '#e9ecdc',
      landBorder: '#708c88',
      communityStroke: '#a4b3a7',
      portugalBg: '#dce5e7',
      portugalBorder: '#94a3b8',
      reliefHigh: '#d97706',
      reliefStroke: '#92400e',
      riverStroke: '#0284c7',
      textPrimary: '#1e293b',
      insetBackground: '#f0f9ff',
    },
    fisico_moderno: {
      seaBg: '#dbeafe',
      coastShadow: '#87cdde',
      landBg: '#f0fdf4',
      landBorder: '#16a34a',
      communityStroke: '#86efac',
      portugalBg: '#f8fafc',
      portugalBorder: '#cbd5e1',
      reliefHigh: '#ca8a04',
      reliefStroke: '#854d0e',
      riverStroke: '#0284c7',
      textPrimary: '#0f172a',
      insetBackground: '#f8fafc',
    },
    nocturno: {
      seaBg: '#09151e',
      coastShadow: '#123b52',
      landBg: '#20383e',
      landBorder: '#63949f',
      communityStroke: '#45626a',
      portugalBg: '#132730',
      portugalBorder: '#1e293b',
      reliefHigh: '#455e57',
      reliefStroke: '#6f8d7c',
      riverStroke: '#38bdf8',
      textPrimary: '#f8fafc',
      insetBackground: '#0d1527',
    },
  }[theme];

  const handleZoom = (delta: number) => {
    setZoomLevel((prev) => {
      const next = Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, prev + delta));
      return next;
    });
  };

  const handleResetZoom = () => {
    setZoomLevel(DEFAULT_MAP_ZOOM);
    setPanOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as Element).closest('button, #vector-editor-overlay')) return;
    if (event.pointerType === 'touch') {
      // Only contacts starting on the map participate; overlays keep their own gestures.
      if (touchPointers.current.size >= 2) return;
      if (touchPointers.current.size === 0) didPan.current = false;
      touchPointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (touchPointers.current.size === 2) {
        const [a, b] = [...touchPointers.current.values()];
        const rect = event.currentTarget.getBoundingClientRect();
        pinchGesture.current = {
          distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), zoom: zoomLevel,
          x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
          centerX: rect.x + rect.width / 2, centerY: rect.y + rect.height / 2,
          panX: panOffset.x, panY: panOffset.y,
        };
        panGesture.current = null;
        didPan.current = true;
        setIsDragging(true);
        for (const id of touchPointers.current.keys()) event.currentTarget.setPointerCapture(id);
        return;
      }
    } else {
      if (!event.isPrimary || touchPointers.current.size > 0) return;
      didPan.current = false;
    }
    panGesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, panX: panOffset.x, panY: panOffset.y };
  };
  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (touchPointers.current.has(event.pointerId)) {
      touchPointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const pinch = pinchGesture.current;
      if (pinch && touchPointers.current.size === 2) {
        const [a, b] = [...touchPointers.current.values()];
        const zoom = Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, pinch.zoom * Math.hypot(b.x - a.x, b.y - a.y) / pinch.distance));
        const ratio = zoom / pinch.zoom;
        setZoomLevel(zoom);
        // Keep the geographic point below the midpoint anchored, even while both fingers move.
        setPanOffset({
          x: (a.x + b.x) / 2 - pinch.centerX - (pinch.x - pinch.centerX - pinch.panX) * ratio,
          y: (a.y + b.y) / 2 - pinch.centerY - (pinch.y - pinch.centerY - pinch.panY) * ratio,
        });
        return;
      }
    }
    const gesture = panGesture.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!didPan.current && Math.hypot(dx, dy) < 6) return;
    didPan.current = true;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    setPanOffset({ x: gesture.panX + dx, y: gesture.panY + dy });
  };
  const finishPan = (event: React.PointerEvent<HTMLDivElement>) => {
    if (touchPointers.current.delete(event.pointerId)) {
      pinchGesture.current = null;
      // Continue with the remaining finger from its current position, without a jump.
      const remaining = [...touchPointers.current.entries()][0];
      panGesture.current = remaining ? {
        pointerId: remaining[0], ...remaining[1], panX: panOffset.x, panY: panOffset.y,
      } : null;
    } else if (panGesture.current?.pointerId === event.pointerId) {
      panGesture.current = null;
    }
    setIsDragging(panGesture.current !== null);
  };

  const handleElementHover = (elem: GeoElement) => {
    if (isVectorEditMode) return;
    setHoveredElement(elem);
    if (onElementHover) {
      onElementHover(elem);
    }
  };

  const handleItemClick = (elem: GeoElement, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    if (!isInteractive) return;
    if (feedbackStatus) return; // Lock map clicks while question feedback is active
    if (onElementHover) {
      onElementHover(elem);
    }
    if (onElementClick) {
      onElementClick(elem);
    } else {
      onSelectElement(elem);
    }
  };

  // In 'explorar' mode, challenge target highlights and feedback markers must never be shown
  const effectiveTargetHighlightId = currentMode !== 'explorar' ? targetHighlightId : null;
  const effectiveFeedbackElementId = currentMode !== 'explorar' ? feedbackElementId : null;

  // Filter elements by layer visibility, but ALWAYS ensure targetHighlightId and feedbackElementId are visible in quiz modes
  const visibleElements = elements.filter((elem) => {
    const isLayerActive = layers[elem.category as keyof MapLayers] ?? true;
    const isTarget = effectiveTargetHighlightId === elem.id;
    const isFeedback = effectiveFeedbackElementId === elem.id;
    return isLayerActive || isTarget || isFeedback;
  });

  const showElementLabel = (element: GeoElement) => layers.showLabels && !blankMode &&
    layers.labelsByCategory?.[element.category] !== false;

  const targetHighlightElement = effectiveTargetHighlightId
    ? elements.find((e) => e.id === effectiveTargetHighlightId)
    : null;

  // Optional flags preserve the previous appearance when callers omit them.
        {/* Mapa base de Europa: relieve, costas, aguas interiores y fronteras. */}
        <rect width="1200" height="675" fill={themeStyles.seaBg} pointerEvents="none" />
        <image id="europe-map-base" href="/europe-background.svg" x={EUROPE_MAP_FRAME.x} y={EUROPE_MAP_FRAME.y}
          width={EUROPE_MAP_FRAME.width} height={EUROPE_MAP_FRAME.height} preserveAspectRatio="none" pointerEvents="none" />
        {layers.showLabels && !blankMode && <g pointerEvents="none" fill={themeStyles.textPrimary} fontSize="11" fontWeight="bold" opacity="0.6">
          <text x="275" y="350" textAnchor="middle">OCÉANO ATLÁNTICO</text>
          <text x="992" y="375" textAnchor="middle">ASIA</text>
          <text x="595" y="660" textAnchor="middle">ÁFRICA</text>
        </g>}


