import React, { useState, useRef, useMemo, useEffect } from 'react';
import { GeoElement, CategoryType } from '../../types/geography';
import { DEFAULT_MAP_ZOOM, EUROPE_MAP_ASSETS, EUROPE_MAP_FRAME, MAP_CONFIG, MAX_MAP_ZOOM, MIN_MAP_ZOOM, PHONE_MAP_ZOOM, ZOOM_STEP } from '../../constants/mapConfig';
import { MAP_THEME_STYLES, MAP_LABEL_FONT_SIZE, RIVER_STYLE, PENINSULA_STYLE, getRiverHitStrokeWidth } from '../../constants/mapStyles';
import type { MapTheme } from '../../constants/mapStyles';
import { CompassRose } from './CompassRose';
import { ZoomIn, ZoomOut, RotateCcw, Pencil } from 'lucide-react';
import { VectorEditOverlay } from './VectorEditOverlay';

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
  peninsulas: boolean;
  picos: boolean;
  costas: boolean;
  mares: boolean;
  islas: boolean;
  unidades_relieve: boolean;
  showLabels: boolean;
  labelsByCategory?: Partial<Record<CategoryType, boolean>>;
  showCountries?: boolean;
  showRelief?: boolean;
}

export type { MapTheme } from '../../constants/mapStyles';

interface EuropeMapProps {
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

export const EuropeMap: React.FC<EuropeMapProps> = ({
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
  const [zoomOverride, setZoomOverride] = useState<number | null>(null);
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
  const [frame, setFrame] = useState({
    x: 0, y: 0, width: 1200, height: 675, scale: 1, initialZoom: DEFAULT_MAP_ZOOM, isPhoneSize: false,
  });
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const bounds = EUROPE_MAP_FRAME;
    const { FIT_INSET: inset, PHONE: phone, VERTICAL_CENTER: centers } = MAP_CONFIG.FRAME;
    const fit = (width: number, height: number) => {
      const availableWidth = width - 2 * inset;
      const availableHeight = height - 2 * inset;
      if (availableWidth <= 0 || availableHeight <= 0) return;
      const scale = Math.min(availableWidth / bounds.width, availableHeight / bounds.height);
      const viewWidth = width / scale;
      const viewHeight = height / scale;
      const centerX = bounds.x + bounds.width / 2;
      const centerY = bounds.y + bounds.height / 2;
      const isPhoneSize = width < phone.SHORT_SIDE_LIMIT ||
        (width < phone.LANDSCAPE_WIDTH_LIMIT && height < phone.SHORT_SIDE_LIMIT);
      const initialZoom = isPhoneSize ? PHONE_MAP_ZOOM : DEFAULT_MAP_ZOOM;
      let verticalCenter: number = centers.LANDSCAPE;
      if (width < height) {
        if (isPhoneSize && currentMode === 'explorar' && !isVectorEditMode) {
          verticalCenter = centers.PHONE_PORTRAIT_EXPLORE;
        } else if (currentMode === 'contrarreloj') {
          verticalCenter = Math.max(centers.PORTRAIT_TIMED_MIN, (bounds.height * scale / 2 + inset) / height);
        } else {
          const { MIN_ASPECT, MAX_ASPECT, MIN_CENTER, MAX_CENTER } = centers.PORTRAIT_OTHER;
          const aspect = Math.max(MIN_ASPECT, Math.min(MAX_ASPECT, width / height));
          const progress = (aspect - MIN_ASPECT) / (MAX_ASPECT - MIN_ASPECT);
          verticalCenter = MIN_CENTER + progress * (MAX_CENTER - MIN_CENTER);
        }
      }
      setFrame({ x: centerX - viewWidth / 2, y: centerY - viewHeight * verticalCenter,
        width: viewWidth, height: viewHeight, scale, initialZoom, isPhoneSize });
    };
    const initial = container.getBoundingClientRect();
    fit(initial.width, initial.height);
    const observer = new ResizeObserver(([entry]) => fit(entry.contentRect.width, entry.contentRect.height));
    observer.observe(container);
    return () => observer.disconnect();
  }, [currentMode, isVectorEditMode]);
  useEffect(() => {
    setZoomOverride(null);
    setPanOffset({ x: 0, y: 0 });
    panGesture.current = null;
    touchPointers.current.clear();
    pinchGesture.current = null;
    didPan.current = false;
    setIsDragging(false);
  }, [currentMode, isVectorEditMode]);
  const zoomLevel = zoomOverride ?? frame.initialZoom;
  const labelScale = (frame.isPhoneSize ? MAP_CONFIG.LABELS.PHONE_SCALE : MAP_CONFIG.LABELS.DEFAULT_SCALE) / zoomLevel;
  const viewWidth = frame.width / zoomLevel;
  const viewHeight = frame.height / zoomLevel;
  const viewX = frame.x + (frame.width - viewWidth) / 2 - panOffset.x / (frame.scale * zoomLevel);
  const viewY = frame.y + (frame.height - viewHeight) / 2 - panOffset.y / (frame.scale * zoomLevel);

  const themeStyles = MAP_THEME_STYLES[theme];

  const handleZoom = (delta: number) => {
    setZoomOverride(current =>
      Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, (current ?? frame.initialZoom) + delta)));
  };

  // The wheel zooms toward the pointer, as in common map interfaces.
  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest('button, #vector-editor-overlay')) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const modeScale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1;
    const wheelDelta = Math.max(-240, Math.min(240, event.deltaY * modeScale));
    const nextZoom = Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, zoomLevel * Math.exp(-wheelDelta * 0.001)));
    if (nextZoom === zoomLevel) return;
    const fractionX = (event.clientX - rect.left) / rect.width;
    const fractionY = (event.clientY - rect.top) / rect.height;
    const worldX = viewX + fractionX * viewWidth;
    const worldY = viewY + fractionY * viewHeight;
    const centerX = frame.x + frame.width / 2;
    const centerY = frame.y + frame.height / 2;
    setPanOffset((current) => ({
      x: current.x + frame.scale * (zoomLevel - nextZoom) * (worldX - centerX),
      y: current.y + frame.scale * (zoomLevel - nextZoom) * (worldY - centerY),
    }));
    setZoomOverride(nextZoom);
  };

  const handleResetZoom = () => {
    setZoomOverride(null);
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
        setZoomOverride(zoom);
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
  return (
    <div
      ref={containerRef}
      className="immersive-map relative w-full h-full select-none"
      style={{
        backgroundColor: themeStyles.seaBg,
        cursor: isDragging ? 'grabbing' : 'grab',
        touchAction: 'none',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onWheel={handleWheel}
      onPointerUp={finishPan}
      onPointerCancel={finishPan}
      onPointerLeave={event => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) finishPan(event);
        setHoveredElement(null);
      }}
      onClickCapture={event => {
        if (didPan.current && !(event.target as Element).closest('button, #vector-editor-overlay')) event.stopPropagation();
        // Keep suppression until a fresh map contact: either finger may produce a click.
      }}
    >

      {/* Zoom / Pan Controls Overlay */}
      <div id="map-tools" className="map-tools absolute top-3 right-3 z-20 flex flex-col gap-2" hidden={controlsHidden}>
        <button
          onClick={() => handleZoom(ZOOM_STEP)}
          aria-label="Acercar mapa"
          title="Acercar mapa"
          disabled={zoomLevel >= MAX_MAP_ZOOM}
          className="w-10 h-10 rounded-full bg-surface-container-lowest dark:bg-slate-800 text-on-surface dark:text-white flex items-center justify-center shadow-[0_3px_0_#d3e4fe] dark:shadow-none active:translate-y-0.5 active:scale-95 disabled:opacity-30 transition-all cursor-pointer"
        >
          <ZoomIn className="w-5 h-5 text-primary" />
        </button>
        <button
          onClick={() => handleZoom(-ZOOM_STEP)}
          aria-label="Alejar mapa"
          title="Alejar mapa · Permite ver los archipiélagos"
          disabled={zoomLevel <= MIN_MAP_ZOOM}
          className="w-10 h-10 rounded-full bg-surface-container-lowest dark:bg-slate-800 text-on-surface dark:text-white flex items-center justify-center shadow-[0_3px_0_#d3e4fe] dark:shadow-none active:translate-y-0.5 active:scale-95 disabled:opacity-30 transition-all cursor-pointer"
        >
          <ZoomOut className="w-5 h-5 text-on-surface-variant" />
        </button>
        {(zoomLevel !== frame.initialZoom || panOffset.x !== 0 || panOffset.y !== 0) && (
          <button
            onClick={handleResetZoom}
            aria-label="Recentrar mapa"
            title="Recuperar el encuadre inicial de Europa"
            className="w-10 h-10 rounded-full bg-primary-fixed dark:bg-blue-950 text-on-primary-fixed dark:text-blue-300 flex items-center justify-center shadow-[0_3px_0_#b4c5ff] dark:shadow-none active:translate-y-0.5 active:scale-95 transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-primary dark:text-blue-400" />
          </button>
        )}
      </div>

      {/* Decorative Classical Compass Rose (Rosa de los vientos náutica) */}
      <div hidden={controlsHidden}
        className="map-chrome map-compass absolute top-4 left-4 z-10 pointer-events-none hidden md:block opacity-90 transition-opacity hover:opacity-100">
        <CompassRose theme={theme} size={78} />
      </div>      

      {/* Vector Editor Toggle & Panel Toggle Buttons (Desktop & Tablet only, located in bottom-right corner) */}
      <div hidden={controlsHidden}
        className="map-chrome map-editor-control absolute bottom-4 right-4 z-20 hidden md:flex items-center gap-2">

        <button
          onClick={onToggleVectorEditMode}
          aria-label={isVectorEditMode ? 'Desactivar modo edición vectorial' : 'Activar modo edición vectorial'}
          title={isVectorEditMode ? 'Desactivar modo edición vectorial' : 'Modo edición vectorial de accidentes'}
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-all cursor-pointer ${
            isVectorEditMode
              ? 'bg-amber-500 text-white shadow-[0_3px_0_#b45309] ring-2 ring-amber-400 ring-offset-2 dark:ring-offset-slate-900 active:translate-y-0.5'
              : 'bg-surface-container-lowest dark:bg-slate-800 text-slate-700 dark:text-slate-200 shadow-[0_3px_0_#d3e4fe] dark:shadow-none hover:bg-slate-100 dark:hover:bg-slate-700 active:translate-y-0.5 active:scale-95'
          }`}
        >
          <Pencil className={`w-5 h-5 ${isVectorEditMode ? 'text-white' : 'text-amber-500 dark:text-amber-400'}`} />
        </button>

      </div>

      {/* SVG Map Canvas */}
      <svg
        data-map-canvas="true"
        ref={svgElementRef}
        viewBox={`${viewX} ${viewY} ${viewWidth} ${viewHeight}`}
        className="w-full h-full"
      >
        <defs>
          <pattern id="seaGridReal" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-blue-300/30 dark:text-slate-700/30" />
          </pattern>
        </defs>

        {/* Mapa base de Europa: relieve, costas, aguas interiores y fronteras. */}
        <rect width="1200" height="675" fill={themeStyles.seaBg} pointerEvents="none" />
        <image id="europe-map-base" href={EUROPE_MAP_ASSETS.background} x={EUROPE_MAP_FRAME.x} y={EUROPE_MAP_FRAME.y}
          width={EUROPE_MAP_FRAME.width} height={EUROPE_MAP_FRAME.height} preserveAspectRatio="none"
          style={{ filter: themeStyles.mapImageFilter }} pointerEvents="none" />
        {layers.showRelief && !blankMode && <image id="europe-map-relief" href={EUROPE_MAP_ASSETS.relief}
          x={EUROPE_MAP_FRAME.x} y={EUROPE_MAP_FRAME.y} width={EUROPE_MAP_FRAME.width} height={EUROPE_MAP_FRAME.height}
          preserveAspectRatio="none" style={{ filter: themeStyles.reliefImageFilter }} pointerEvents="none" />}
        {layers.showCountries && <image id="europe-country-lines"
          href={blankMode ? EUROPE_MAP_ASSETS.borders : EUROPE_MAP_ASSETS.countries}
          x={EUROPE_MAP_FRAME.x} y={EUROPE_MAP_FRAME.y} width={EUROPE_MAP_FRAME.width} height={EUROPE_MAP_FRAME.height}
          preserveAspectRatio="none" style={{ filter: blankMode ? themeStyles.boundaryImageFilter : themeStyles.countryImageFilter }} pointerEvents="none" />}
        <image id="europe-coast-overlay" href={EUROPE_MAP_ASSETS.coast}
          x={EUROPE_MAP_FRAME.x} y={EUROPE_MAP_FRAME.y} width={EUROPE_MAP_FRAME.width} height={EUROPE_MAP_FRAME.height}
          preserveAspectRatio="none" style={{ filter: themeStyles.coastImageFilter }} pointerEvents="none" />
        {layers.showLabels && !blankMode && <g pointerEvents="none" fill={themeStyles.textPrimary} fontSize={MAP_LABEL_FONT_SIZE.regional * labelScale} fontWeight="600" opacity="0.72">
          <text x="1008" y="375" textAnchor="middle">ASIA</text>
          <text x="595" y="668" textAnchor="middle">ÁFRICA</text>
        </g>}

        {/* ============================================================== */}
        {/* INTERACTIVE GEOGRAPHIC ACCIDENTS */}
        {/* ============================================================== */}

        {/* 1. CORDILLERAS Y PENÍNSULAS (polígonos interactivos) */}
        {(layers.montanas || layers.peninsulas || targetHighlightElement?.category === 'montanas' || targetHighlightElement?.category === 'peninsulas') &&
          visibleElements
            .filter((e) => (e.category === 'montanas' || e.category === 'peninsulas') && e.svgType === 'polygon')
            // Dibujar primero las penínsulas y luego las cordilleras para que estas queden por encima y se puedan seleccionar.
            .sort((a, b) => Number(b.category === 'peninsulas') - Number(a.category === 'peninsulas'))
            .map((elem) => {
              const isPeninsula = elem.category === 'peninsulas';
              const isSelected = selectedElement?.id === elem.id;
              const isHovered = hoveredElement?.id === elem.id;
              const isTargetHighlight = effectiveTargetHighlightId === elem.id;
              const isFeedback = effectiveFeedbackElementId === elem.id;
              const baseFill = isPeninsula ? '#0891b2' : themeStyles.reliefHigh;
              const baseStroke = isPeninsula ? '#0e7490' : themeStyles.reliefStroke;

              return (
                <g key={elem.id} className="cursor-pointer" onClick={(e) => handleItemClick(elem, e)}>
                  <path
                    d={elem.svgPath}
                    fill={
                      isFeedback
                        ? feedbackStatus === 'correct' ? '#22c55e' : '#ef4444'
                        : isTargetHighlight ? '#f43f5e'
                        : isSelected ? (isPeninsula ? '#0e7490' : '#f59e0b')
                        : isHovered ? (isPeninsula ? '#06b6d4' : '#ea580c')
                        : baseFill
                    }
                    fillOpacity={isTargetHighlight ? (isPeninsula ? PENINSULA_STYLE.targetOpacity : 0.9) : isSelected ? (isPeninsula ? PENINSULA_STYLE.selectedOpacity : 0.85) : isHovered ? (isPeninsula ? PENINSULA_STYLE.hoverOpacity : 0.85) : (isPeninsula ? PENINSULA_STYLE.fillOpacity : 0.65)}
                    stroke={isTargetHighlight ? '#be123c' : isSelected || isHovered ? (isPeninsula ? '#155e75' : '#78350f') : baseStroke}
                    strokeWidth={isTargetHighlight ? (isPeninsula ? PENINSULA_STYLE.targetStrokeWidth : 3.5) : isSelected || isHovered ? (isPeninsula ? PENINSULA_STYLE.hoverStrokeWidth : 2.5) : (isPeninsula ? PENINSULA_STYLE.strokeWidth : 1.4)}
                    strokeLinejoin="round"
                    className="transition-all duration-200"
                    onMouseEnter={() => handleElementHover(elem)}
                    onMouseLeave={() => setHoveredElement(null)}
                  />
                  {!isPeninsula && (
                    <path d={elem.svgPath} fill="none" stroke="#ffffff" strokeWidth="1.2" strokeDasharray="4 6" opacity="0.5" pointerEvents="none" />
                  )}
                  {showElementLabel(elem) && (
                    <text
                      x={elem.mapX}
                      y={elem.mapY}
                      textAnchor="middle"
                      fill={isPeninsula ? '#0e7490' : themeStyles.reliefLabel}
                      fontSize={MAP_LABEL_FONT_SIZE.feature * labelScale}
                      fontWeight="bold"
                      className="pointer-events-none drop-shadow-sm"
                      style={{ textShadow: themeStyles.labelTextShadow }}
                    >
                      {elem.name}
                      {currentMode === 'explorar' && visitedAtlasIds?.includes(elem.id) ? ' ✓' : ''}
                    </text>
                  )}
                </g>
              );
            })}

        {/* 2. RÍOS Y AFLUENTES (Los afluentes nuevos usan trazados didácticos simplificados.) */}
        {(layers.rios || layers.afluentes || targetHighlightElement?.category === 'rios' || targetHighlightElement?.category === 'afluentes') &&
          visibleElements
            .filter((e) => (e.category === 'rios' || e.category === 'afluentes') && e.svgType === 'polyline')
            .map((elem) => {
              const isSelected = selectedElement?.id === elem.id;
              const isHovered = hoveredElement?.id === elem.id;
              const isTargetHighlight = effectiveTargetHighlightId === elem.id;
              const isFeedback = effectiveFeedbackElementId === elem.id;

              return (
                <g key={elem.id} className="cursor-pointer" onClick={(e) => handleItemClick(elem, e)}
                  onMouseEnter={() => handleElementHover(elem)} onMouseLeave={() => setHoveredElement(null)}>
                  {/* Invisible wide hit path for comfortable clicking */}
                  <path
                    d={elem.svgPath}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={getRiverHitStrokeWidth(zoomLevel)}
                    strokeLinecap={RIVER_STYLE.lineCap}
                    pointerEvents="stroke"
                  />

                  {/* Outer pulse/glow on selection or target */}
                  {(isSelected || isHovered || isTargetHighlight || isFeedback) && (
                    <path
                      d={elem.svgPath}
                      fill="none"
                      stroke={
                        isFeedback
                          ? feedbackStatus === 'correct'
                            ? RIVER_STYLE.feedbackCorrect
                            : RIVER_STYLE.feedbackIncorrect
                          : isTargetHighlight
                          ? RIVER_STYLE.targetStroke
                          : RIVER_STYLE.hoverGlowStroke
                      }
                      strokeWidth={isTargetHighlight ? RIVER_STYLE.targetGlowWidth : RIVER_STYLE.hoverGlowWidth}
                      strokeLinecap={RIVER_STYLE.lineCap}
                      opacity={isTargetHighlight ? RIVER_STYLE.targetGlowOpacity : RIVER_STYLE.hoverGlowOpacity}
                      className="animate-pulse"
                    />
                  )}

                  {/* Main visible river line */}
                  <path
                    d={elem.svgPath}
                    fill="none"
                    stroke={
                      isFeedback
                        ? feedbackStatus === 'correct'
                          ? RIVER_STYLE.feedbackCorrect
                          : RIVER_STYLE.feedbackIncorrect
                        : isTargetHighlight
                        ? RIVER_STYLE.targetStroke
                        : isSelected
                        ? isVectorEditMode ? 'var(--ui-accent)' : themeStyles.riverSelectedStroke
                        : isHovered
                        ? themeStyles.riverHoverStroke
                        : themeStyles.riverStroke
                    }
                    strokeWidth={isTargetHighlight ? RIVER_STYLE.targetWidth : isSelected || isHovered ? RIVER_STYLE.hoverWidth : elem.category === 'afluentes' ? RIVER_STYLE.tributaryWidth : RIVER_STYLE.defaultWidth}
                    strokeLinecap={RIVER_STYLE.lineCap}
                    strokeLinejoin="round"
                    className="transition-all duration-200"
                    pointerEvents="none"
                  />

                  {/* River Label */}
                  {showElementLabel(elem) && (
                    <text
                      x={elem.mapX}
                      y={elem.mapY - 8}
                      textAnchor="middle"
                      fill={themeStyles.riverLabel}
                      fontSize={MAP_LABEL_FONT_SIZE.feature * labelScale}
                      fontWeight="bold"
                      className="pointer-events-none"
                      style={{ textShadow: themeStyles.labelTextShadow }}
                    >
                      {elem.name}
                      {currentMode === 'explorar' && visitedAtlasIds?.includes(elem.id) ? ' ✓' : ''}
                    </text>
                  )}
                </g>
              );
            })}

        {/* 3. PUNTOS Y MARCADORES (Picos, Costas, Islas, Mesetas) */}
        {visibleElements.filter(e => e.svgType === 'point').map((elem) => {
            const markerPosition = markerPositions[elem.id];
            const markerMoved = Math.hypot(markerPosition.x - elem.mapX, markerPosition.y - elem.mapY) > 1;
            const isSelected = selectedElement?.id === elem.id;
            const isHovered = hoveredElement?.id === elem.id;
            const isTargetHighlight = effectiveTargetHighlightId === elem.id;
            const isFeedback = effectiveFeedbackElementId === elem.id;

            const categoryColors: Record<CategoryType, string> = {
              picos: '#ef4444',
              costas: '#0d9488',
              mares: '#2563eb',
              islas: '#16a34a',
              unidades_relieve: '#8b5cf6',
              rios: '#0284c7',
              afluentes: '#0891b2',
              montanas: '#d97706',
              peninsulas: '#0891b2',
            };

            const markerColor = isFeedback
              ? feedbackStatus === 'correct'
                ? '#22c55e'
                : '#ef4444'
              : isTargetHighlight
              ? '#e11d48'
              : isSelected
              ? isVectorEditMode ? 'var(--ui-accent)' : '#2563eb'
              : categoryColors[elem.category] || '#ef4444';

            return (
              <g
                key={elem.id}
                data-geo-id={elem.id}
                pointerEvents="none"
                className="cursor-pointer group"
                transform={`translate(${markerPosition.x}, ${markerPosition.y})`}
                onClick={(e) => handleItemClick(elem, e)}
                onMouseEnter={() => handleElementHover(elem)}
                onMouseLeave={() => setHoveredElement(null)}
              >
                {/* Connect a displaced selector to its true geographic anchor. */}
                {markerMoved && <g pointerEvents="none">
                  <line x1="0" y1="0" x2={elem.mapX - markerPosition.x} y2={elem.mapY - markerPosition.y}
                    stroke={markerColor} strokeWidth="1" opacity="0.7" />
                  <circle cx={elem.mapX - markerPosition.x} cy={elem.mapY - markerPosition.y}
                    r="2.5" fill={markerColor} stroke={themeStyles.landBg} strokeWidth="0.8" />
                </g>}
                {/* Only this disk captures input; halos, labels and lines never block other selectors. */}
                <circle data-selector-hit={elem.id} cx="0" cy="0" r={SELECTOR_HIT_RADIUS}
                  fill="transparent" pointerEvents="all" />
                <g transform="scale(0.9)">

                {/* Visited indicator ring in Atlas mode */}
                {currentMode === 'explorar' && visitedAtlasIds?.includes(elem.id) && (
                  <circle
                    cx="0"
                    cy="0"
                    r="15"
                    fill="none"
                    stroke={isVectorEditMode ? 'var(--ui-accent)' : '#10b981'}
                    strokeWidth="1.6"
                    strokeDasharray="3 2"
                    opacity="0.85"
                  />
                )}

                {/* Animated halo if highlighted / target */}
                {isTargetHighlight ? (
                  <>
                    <circle
                      cx="0"
                      cy="0"
                      r="26"
                      fill="none"
                      stroke="#f43f5e"
                      strokeWidth="2.5"
                      opacity="0.8"
                      className="animate-ping"
                      style={{ animationDuration: '1.2s' }}
                    />
                    <circle
                      cx="0"
                      cy="0"
                      r="16"
                      fill="#f43f5e"
                      fillOpacity="0.3"
                      stroke="#e11d48"
                      strokeWidth="2"
                    />
                  </>
                ) : (isSelected || isFeedback) && (
                  <circle
                    cx="0"
                    cy="0"
                    r={isSelected ? 18 : 22}
                    fill={markerColor}
                    opacity="0.35"
                    className="animate-ping"
                  />
                )}

                {/* Specific Shape based on Category */}
                {(elem.category === 'picos' || elem.category === 'montanas') ? (
                  // Mountain Peak with Snow Cap
                  <g>
                    <polygon
                      points="0,-14 -10,8 10,8"
                      fill={markerColor}
                      stroke="#ffffff"
                      strokeWidth="1.8"
                      className="transition-transform group-hover:scale-125"
                    />
                    <polygon points="0,-14 -4,-6 4,-6" fill="#ffffff" />
                  </g>
                ) : elem.category === 'costas' ? (
                  // Coastal Beacon / Lighthouse Dot
                  <g>
                    <circle
                      cx="0"
                      cy="0"
                      r={isSelected || isHovered ? 8 : 6}
                      fill={markerColor}
                      stroke="#ffffff"
                      strokeWidth="2"
                      className="transition-transform group-hover:scale-125"
                    />
                    <circle cx="0" cy="0" r="2.5" fill="#ffffff" />
                  </g>
                ) : (elem.category === 'mares' || elem.category === 'rios' || elem.category === 'afluentes') ? (
                  // Sea & Ocean Waves Marker
                  <g>
                    <circle
                      cx="0"
                      cy="0"
                      r={isSelected || isHovered ? 12 : 9.5}
                      fill={markerColor}
                      stroke="#ffffff"
                      strokeWidth="2"
                      opacity="0.9"
                      className="transition-transform group-hover:scale-125 shadow-sm"
                    />
                    <path
                      d="M -5 1 Q -2.5 -2.5 0 1 T 5 1"
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth="1.8"
                      strokeLinecap={RIVER_STYLE.lineCap}
                    />
                  </g>
                ) : elem.category === 'islas' ? (
                  // Island Pin
                  <g>
                    <circle
                      cx="0"
                      cy="0"
                      r={isSelected || isHovered ? 8 : 6.5}
                      fill={markerColor}
                      stroke="#ffffff"
                      strokeWidth="2"
                      className="transition-transform group-hover:scale-125"
                    />
                    <circle cx="0" cy="0" r="2" fill="#ffffff" />
                  </g>
                ) : (
                  // Plateau / Depression Marker
                  <g>
                    <rect
                      x="-8"
                      y="-8"
                      width="16"
                      height="16"
                      rx="4"
                      fill={markerColor}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      className="transition-transform group-hover:scale-125"
                    />
                  </g>
                )}

                </g>
                {/* River and range labels are already rendered alongside their paths. */}
                {elem.svgType === 'point' && showElementLabel(elem) && (
                  <text
                    x={elem.labelOffset?.x ?? 0}
                    y={elem.labelOffset?.y ?? (elem.category === 'picos' ? -18 : 18)}
                    textAnchor="middle"
                    fill={themeStyles.textPrimary}
                    fontSize={MAP_LABEL_FONT_SIZE.feature * labelScale}
                    fontWeight="bold"
                    className="pointer-events-none select-none drop-shadow-sm"
                    style={{ textShadow: themeStyles.labelTextShadow }}
                  >
                    {elem.name}
                    {currentMode === 'explorar' && visitedAtlasIds?.includes(elem.id) ? ' ✓' : ''}
                  </text>
                )}
              </g>
            );
          })}

        {/* 4. DEDICATED HIGH-CONTRAST TARGET BEACON (For "Identificar" & "Contrarreloj" Challenge Modes) */}
        {currentMode !== 'explorar' && targetHighlightElement && (() => {
          let beaconText = '¿QUÉ ES?';
          if (currentMode === 'contrarreloj') {
            beaconText = '¿ES ESTE?';
          } else if (targetHighlightElement.category === 'afluentes') beaconText = '¿QUÉ AFLUENTE ES?';
          else if (targetHighlightElement.category === 'rios') beaconText = '¿QUÉ RÍO ES?';
          else if (targetHighlightElement.category === 'montanas') beaconText = '¿QUÉ CORDILLERA ES?';
          else if (targetHighlightElement.category === 'peninsulas') beaconText = '¿QUÉ PENÍNSULA ES?';
          else if (targetHighlightElement.category === 'picos') beaconText = '¿QUÉ PICO ES?';
          else if (targetHighlightElement.category === 'islas') beaconText = '¿QUÉ ISLA ES?';
          else if (targetHighlightElement.category === 'mares') beaconText = '¿QUÉ MAR/OCÉANO?';
          else if (targetHighlightElement.category === 'costas') {
            beaconText = targetHighlightElement.subCategory === 'Golfo' 
              ? '¿QUÉ GOLFO ES?' 
              : targetHighlightElement.subCategory === 'Cabo'
              ? '¿QUÉ CABO ES?'
              : targetHighlightElement.subCategory === 'Canal'
              ? '¿QUÉ CANAL ES?'
              : '¿QUÉ ACCIDENTE COSTERO ES?';
          } else if (targetHighlightElement.category === 'unidades_relieve') {
            beaconText = '¿QUÉ RELIEVE ES?';
          }

          const badgeWidth = Math.max(76, beaconText.length * 6.8 + 18);

          return (
            <g
              className="pointer-events-none"
              transform={`translate(${markerPositions[targetHighlightElement.id]?.x ?? targetHighlightElement.mapX}, ${markerPositions[targetHighlightElement.id]?.y ?? targetHighlightElement.mapY})`}
            >
              {/* Concentric radar pulse ring */}
              <circle
                cx="0"
                cy="0"
                r="30"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="3"
                opacity="0.8"
                className="animate-ping"
                style={{ animationDuration: '1.5s' }}
              />
              {/* Persistent glowing radar circle */}
              <circle
                cx="0"
                cy="0"
                r="18"
                fill="#f43f5e"
                fillOpacity="0.25"
                stroke="#e11d48"
                strokeWidth="2.5"
                strokeDasharray="4 3"
              />
              {/* Solid high-contrast center bullseye */}
              <circle cx="0" cy="0" r="5" fill="#ffffff" stroke="#e11d48" strokeWidth="2.5" />

              {/* Bouncing pointer pin with high-contrast category-specific badge */}
              <g className="animate-bounce" style={{ animationDuration: '0.9s' }}>
                <g transform="translate(0, -22)">
                  <rect
                    x={-badgeWidth / 2}
                    y="-18"
                    width={badgeWidth}
                    height="18"
                    rx="9"
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth="2"
                    className="drop-shadow-md"
                  />
                  <text
                    x="0"
                    y="-5"
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize={MAP_LABEL_FONT_SIZE.challenge * labelScale}
                    fontWeight="900"
                    letterSpacing="0.4"
                  >
                    {beaconText}
                  </text>
                  <polygon points="-5,0 5,0 0,6" fill="#e11d48" />
                </g>
              </g>
            </g>
          );
        })()}

        {/* Vector Editing Interactive Overlay */}
        {isVectorEditMode && editingElement && onUpdateElementGeometry && (
          <VectorEditOverlay
            key={`${editingElement.id}-${editingElement.svgType}`}
            element={editingElement}
            onUpdateElementGeometry={onUpdateElementGeometry}
            svgRef={svgElementRef}
            zoomLevel={zoomLevel}
          />
        )}
      </svg>

      {/* Floating Hover Tooltip (Disabled during vector edit mode) */}
      {hoveredElement && showElementLabel(hoveredElement) && !isVectorEditMode && (
        <div
          className="pointer-events-none absolute bottom-18 right-4 z-30 flex items-center gap-3 bg-slate-900/95 text-white px-4 py-2.5 rounded-2xl shadow-xl backdrop-blur-md border border-slate-700 animate-fadeIn"
        >
          <div className="flex flex-col">
            <span className="text-xs uppercase tracking-wider text-amber-400 font-semibold flex items-center gap-2">
              <span>{hoveredElement.subCategory || hoveredElement.category}</span>
              {currentMode === 'explorar' && (
                visitedAtlasIds?.includes(hoveredElement.id) ? (
                  <span className="text-[10px] bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.2 rounded-full font-bold">
                    ✓ Visitado (+10 pts)
                  </span>
                ) : (
                  <span className="text-[10px] bg-amber-500/30 text-amber-300 border border-amber-500/50 px-1.5 py-0.2 rounded-full font-bold animate-pulse">
                    ✨ ¡Nuevo! +10 XP
                  </span>
                )
              )}
            </span>
            <span className="text-base font-bold text-white">{hoveredElement.name}</span>
            {hoveredElement.elevationOrLength && (
              <span className="text-xs text-slate-300">
                📏 {hoveredElement.elevationOrLength}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
