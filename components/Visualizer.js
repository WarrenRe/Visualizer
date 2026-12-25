import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Waves, Maximize2, Minimize2, RefreshCw, Glasses } from 'lucide-react';
import { ImmersiveXR } from './ImmersiveXR.js';

export const Visualizer = ({
  settings,
  uiVisible,
  entered,
  launchMode,
  opticalAr,
  setOpticalAr,
  calmMotion,
  setCalmMotion,
  cycleMode,
  onToggleCycle
}) => {
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const canvasRef = useRef(null);
  const requestRef = useRef(0);
  const audioContextRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const analyserRef = useRef(null);
  const dataArrayRef = useRef(null);
  const [isMobile, setIsMobile] = useState(false);

  const [audioEnabled, setAudioEnabled] = useState(false);
  const [demoPulse, setDemoPulse] = useState(false);
  const [micPermission, setMicPermission] = useState('unknown');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [immersiveMode, setImmersiveMode] = useState(false);

  const objects = useRef([]);
  const ripples = useRef([]);
  const waves = useRef([]);
  const globalTime = useRef(0);
  const lastAudioTimeRef = useRef(Date.now());
  const lastDemoBeatRef = useRef(0);
  const pointerDownRef = useRef(false);

  const GRID_SPACING = 27.5;
  const SPHERE_RADIUS = 9;

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('resize', checkMobile);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const stopAudio = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    dataArrayRef.current = null;
    setAudioEnabled(false);
  };

  const startAudio = async () => {
    try {
      stopAudio();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const analyser = audioCtx.createAnalyser();
      const source = audioCtx.createMediaStreamSource(stream);

      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.55;
      source.connect(analyser);

      audioContextRef.current = audioCtx;
      analyserRef.current = analyser;
      dataArrayRef.current = new Uint8Array(analyser.frequencyBinCount);

      setAudioEnabled(true);
      setDemoPulse(false);
      setMicPermission('granted');
      lastAudioTimeRef.current = Date.now();
    } catch (err) {
      console.warn('Microphone access denied or unavailable:', err);
      setMicPermission('denied');
      setDemoPulse(true);
    }
  };

  // Trigger chosen mode immediately when user clicks past the gesture-gated entry portal
  useEffect(() => {
    if (!entered) return;
    if (launchMode === 'mic' || launchMode === 'vr') {
      startAudio();
      if (launchMode === 'vr') setImmersiveMode(true);
    } else if (launchMode === 'demo') {
      setDemoPulse(true);
      lastAudioTimeRef.current = Date.now();
    }
    return () => stopAudio();
  }, [entered, launchMode]);

  const spawnInteractiveImpulse = (x, y, strength = 0.85) => {
    lastAudioTimeRef.current = Date.now();
    if (settingsRef.current.audioReactionMode === 'Wave') {
      waves.current.push({ x: Math.max(0, x - 40), strength, active: true });
    } else {
      ripples.current.push({ r: 0, cx: x, cy: y, strength, active: true });
    }
  };

  // Spacebar launches a centered ripple impulse
  useEffect(() => {
    const onKey = (e) => {
      if (!entered) return;
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        spawnInteractiveImpulse(window.innerWidth / 2, window.innerHeight / 2, 0.9);
      } else if (e.key.toLowerCase() === 'm') {
        if (audioEnabled) stopAudio(); else startAudio();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entered, audioEnabled]);

  const initGrid = (w, h) => {
    const arr = [];
    let id = 0;

    if (settings.layoutMode === 'Vector') {
      const cx = w / 2;
      const cy = h / 2;
      const maxRadius = Math.sqrt(cx * cx + cy * cy);
      const numRays = 30;
      let r = 30;
      while (r < maxRadius) {
        const calculatedSize = Math.max(2, r * 0.05);
        const tangentialLimit = ((Math.PI * 2 * r) / numRays) / 2 * 0.85;
        const size = Math.min(calculatedSize, tangentialLimit);
        for (let i = 0; i < numRays; i++) {
          const theta = (i * Math.PI * 2) / numRays;
          const bx = cx + Math.cos(theta) * r;
          const by = cy + Math.sin(theta) * r;
          arr.push({ id: id++, baseX: bx, baseY: by, x: bx, y: by, vx: 0, vy: 0, size, hop: 0, hopVel: 0, currentRadius: size });
        }
        r += (size * 2) + 10;
      }
    } else {
      const spacing = window.innerWidth < 640 ? 32 : GRID_SPACING;
      const cols = Math.ceil(w / spacing) + 2;
      const rows = Math.ceil(h / spacing) + 2;
      const totalW = cols * spacing;
      const totalH = rows * spacing;
      const offsetX = (w - totalW) / 2;
      const offsetY = (h - totalH) / 2;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = c * spacing + offsetX;
          const by = r * spacing + offsetY;
          arr.push({ id: id++, baseX: bx, baseY: by, x: bx, y: by, vx: 0, vy: 0, size: SPHERE_RADIUS, hop: 0, hopVel: 0, currentRadius: SPHERE_RADIUS });
        }
      }
    }
    objects.current = arr;
  };

  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
      initGrid(w, h);
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, [settings.layoutMode]);

  useEffect(() => {
    if (immersiveMode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const SPRING_STIFFNESS = calmMotion ? 0.018 : 0.03;
    const SPRING_DAMPING = isMobile ? 0.06 : 0.08;
    const DRAG = isMobile ? 0.93 : 0.90;
    const RIPPLE_SPEED_BASE = calmMotion ? 12.5 : 22.5;
    const RIPPLE_WIDTH = 42;
    const ANCHOR_STRENGTH = 0.05;
    const COLLISION_STIFFNESS = 0.08;
    const RIPPLE_PUSH_FORCE = calmMotion ? 0.04 : 0.075;

    const animate = () => {
      const s = settingsRef.current;
      const now = Date.now();
      let volume = 0;
      let isLoud = false;
      let normalizedVol = 0;

      if (analyserRef.current && dataArrayRef.current) {
        analyserRef.current.getByteFrequencyData(dataArrayRef.current);
        const avg = dataArrayRef.current.reduce((a, b) => a + b, 0) / dataArrayRef.current.length;
        volume = Math.min(avg * s.audioGain, 255);
        normalizedVol = volume / 255;
        if (volume > 25) isLoud = true;
      } else if (demoPulse && entered) {
        // Gentle ambient rhythmic pulse when running in No-Mic Demo Mode
        const beatMs = calmMotion ? 1600 : 950;
        if (now - lastDemoBeatRef.current > beatMs) {
          lastDemoBeatRef.current = now;
          isLoud = true;
          normalizedVol = calmMotion ? 0.45 : 0.72;
        }
      }

      if (isLoud) lastAudioTimeRef.current = now;

      const timeSinceAudio = now - lastAudioTimeRef.current;
      const shrinkProgress = Math.min(timeSinceAudio / 8000, 1);
      const idleSizeScale = 1 - (0.45 * shrinkProgress);

      globalTime.current += calmMotion ? 0.005 : 0.01;

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const maxDist = Math.sqrt(cx * cx + cy * cy);

      const bgHue = s.backgroundColor;
      const bgLight = opticalAr ? 0 : s.backgroundBrightness;
      ctx.fillStyle = opticalAr ? '#000000' : `hsl(${bgHue}, 50%, ${bgLight}%)`;
      ctx.fillRect(0, 0, w, h);

      const isWaveMode = s.audioReactionMode === 'Wave';

      if (isWaveMode) {
        if (isLoud && (demoPulse || Math.random() > 0.92)) {
          waves.current.push({ x: 0, strength: normalizedVol, active: true });
        }
        for (let i = waves.current.length - 1; i >= 0; i--) {
          const wv = waves.current[i];
          wv.x += RIPPLE_SPEED_BASE;
          if (wv.x > w + 200) waves.current.splice(i, 1);
        }
      } else {
        if (isLoud && (demoPulse || Math.random() > 0.85)) {
          ripples.current.push({ r: 0, cx, cy, strength: normalizedVol, active: true });
        }
        for (let i = ripples.current.length - 1; i >= 0; i--) {
          const r = ripples.current[i];
          r.r += RIPPLE_SPEED_BASE + (r.strength * (calmMotion ? 4 : 10));
          if (r.r > maxDist * 1.5) ripples.current.splice(i, 1);
        }
      }

      const hasRipples = ripples.current.length > 0;
      const hasWaves = waves.current.length > 0;
      const objCount = objects.current.length;
      const baseHue = s.baseHue;
      const audioHueShift = s.audioHueShift;

      for (let i = 0; i < objCount; i++) {
        const obj = objects.current[i];
        const springForce = -SPRING_STIFFNESS * obj.hop - SPRING_DAMPING * obj.hopVel;
        obj.hopVel += springForce;
        if (isWaveMode && hasWaves) {
          for (const wv of waves.current) {
            const waveX = wv.x + Math.sin(obj.y * 0.01 + globalTime.current) * 50;
            if (Math.abs(obj.baseX - waveX) < RIPPLE_WIDTH) {
              obj.hopVel += wv.strength * 0.08;
              obj.vx += wv.strength * RIPPLE_PUSH_FORCE;
            }
          }
        } else if (!isWaveMode && hasRipples) {
          for (const rip of ripples.current) {
            const rx = rip.cx ?? cx;
            const ry = rip.cy ?? cy;
            const dx = obj.baseX - rx;
            const dy = obj.baseY - ry;
            const distFromOrigin = Math.sqrt(dx * dx + dy * dy);
            if (Math.abs(distFromOrigin - rip.r) < RIPPLE_WIDTH) {
              const dirX = distFromOrigin > 0 ? dx / distFromOrigin : 0;
              const dirY = distFromOrigin > 0 ? dy / distFromOrigin : 0;
              obj.hopVel += rip.strength * 0.08;
              const push = rip.strength * RIPPLE_PUSH_FORCE;
              obj.vx += dirX * push;
              obj.vy += dirY * push;
            }
          }
        }
        obj.hop += obj.hopVel;
        if (obj.hop < 0) { obj.hop = 0; obj.hopVel *= -0.5; }
        const safeHop = Math.min(obj.hop, calmMotion ? 4.5 : 8);
        obj.currentRadius = obj.size * idleSizeScale * (1 + safeHop * 0.2);
      }

      for (let i = 0; i < objCount; i++) {
        const obj = objects.current[i];
        obj.vx += (obj.baseX - obj.x) * ANCHOR_STRENGTH;
        obj.vy += (obj.baseY - obj.y) * ANCHOR_STRENGTH;
        obj.vx *= DRAG;
        obj.vy *= DRAG;
      }

      for (let i = 0; i < objCount; i++) {
        const o1 = objects.current[i];
        for (let j = i + 1; j < objCount; j++) {
          const o2 = objects.current[j];
          if (Math.abs(o2.x - o1.x) > 40 || Math.abs(o2.y - o1.y) > 40) continue;
          const dx = o2.x - o1.x;
          const dy = o2.y - o1.y;
          const distSq = dx * dx + dy * dy;
          const minDist = o1.currentRadius + o2.currentRadius;
          if (distSq < minDist * minDist && distSq > 0.001) {
            const dist = Math.sqrt(distSq);
            const force = (minDist - dist) * COLLISION_STIFFNESS;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            o1.vx -= fx; o1.vy -= fy; o2.vx += fx; o2.vy += fy;
          }
        }
      }

      for (let i = 0; i < objCount; i++) {
        const obj = objects.current[i];
        obj.x += obj.vx;
        obj.y += obj.vy;

        ctx.beginPath();
        ctx.arc(obj.x, obj.y, obj.currentRadius, 0, Math.PI * 2);
        if (!opticalAr) {
          ctx.shadowOffsetX = -3; ctx.shadowOffsetY = 3;
          ctx.shadowColor = 'rgba(0, 0, 0, 0.9)'; ctx.shadowBlur = 2;
        }
        const hopFactor = Math.min(obj.hop / 2, 1);
        let fillStyle = '';
        if (s.audioReactionMode === 'Immerse') {
          const t = Math.min(hopFactor * 1.5, 1);
          const h1 = baseHue, s1 = s.objectSaturation, l1 = opticalAr ? 52 : 35;
          const h2 = bgHue, s2 = 50, l2 = bgLight;
          fillStyle = `hsl(${h1 + (h2 - h1) * t}, ${s1 + (s2 - s1) * t}%, ${l1 + (l2 - l1) * t}%)`;
        } else {
          let saturation = s.objectSaturation;
          let lightness = opticalAr ? 52 : 35;
          let currentHue = baseHue;
          if (s.customEffectColor) {
            let diff = s.effectHue - baseHue;
            while (diff < -180) diff += 360;
            while (diff > 180) diff -= 360;
            currentHue = (baseHue + diff * Math.min(hopFactor * 1.5, 1) + 360) % 360;
          } else {
            currentHue = (baseHue + audioHueShift * hopFactor) % 360;
          }
          if (hopFactor > 0.01) {
            saturation = Math.min(s.objectSaturation + hopFactor * 60, 100);
            lightness = Math.min(92, lightness + hopFactor * s.audioBrightnessBoost);
          }
          fillStyle = `hsl(${currentHue}, ${saturation}%, ${lightness}%)`;
        }
        ctx.fillStyle = fillStyle;
        ctx.fill();
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      }

      if (s.textOverlay || s.subTextOverlay) {
        ctx.save();
        let finalOpacity = 1;
        let textFillStyle = '';
        if (s.customTextOverlayColor) {
          let alpha = 1;
          if (s.audioReactionMode === 'Immerse') {
            const sampleHop = objects.current[Math.floor(objCount / 2)]?.hop || 0;
            alpha = 1 - Math.min(sampleHop / 2, 1);
          }
          textFillStyle = `hsla(${s.textOverlayHue}, ${s.textOverlaySaturation}%, ${s.textOverlayBrightness}%, ${alpha})`;
          finalOpacity = alpha;
        } else {
          const contrastOpacity = opticalAr ? 1 : Math.abs(bgLight - 50) / 50;
          if (s.audioReactionMode === 'Immerse') {
            const sampleHop = objects.current[Math.floor(objCount / 2)]?.hop || 0;
            finalOpacity = contrastOpacity * (1 - Math.min(sampleHop / 2, 1));
          } else {
            finalOpacity = contrastOpacity;
          }
          const val = bgLight < 50 ? 255 : 0;
          textFillStyle = `rgba(${val}, ${val}, ${val}, ${finalOpacity})`;
        }

        ctx.translate(cx, cy);
        const mainText = s.textOverlay;
        let mainFontSize = h;
        const font = s.fontFamily;
        ctx.font = `900 ${mainFontSize}px '${font}'`;
        const width = ctx.measureText(mainText).width;
        if (width > w) mainFontSize = mainFontSize * (w / width);
        mainFontSize *= 0.92;

        if (s.textHighlight) {
          ctx.save();
          const highlightHeight = mainFontSize + s.textHighlightPadding;
          const rectY = -(highlightHeight / 2) + s.textHighlightYOffset;
          if (s.textHighlightMode === 'Custom') {
            const fillAlpha = s.textHighlightOpacity / 100;
            ctx.fillStyle = `hsla(${s.textHighlightHue}, ${s.textHighlightSaturation}%, ${s.textHighlightBrightness}%, ${fillAlpha})`;
          } else {
            ctx.fillStyle = 'rgba(0, 0, 0, 1)';
          }
          ctx.fillRect(-cx, rectY, w, highlightHeight);
          if (s.textHighlightBorder) {
            ctx.lineWidth = 14;
            ctx.strokeStyle = `hsl(${s.textHighlightBorderHue}, ${s.textHighlightBorderSaturation}%, ${s.textHighlightBorderBrightness}%)`;
            ctx.beginPath();
            ctx.moveTo(-cx, rectY); ctx.lineTo(w - cx, rectY);
            const bottomY = rectY + highlightHeight - 8;
            ctx.moveTo(-cx, bottomY); ctx.lineTo(w - cx, bottomY);
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (s.mirrorShadow && mainText) {
          ctx.save();
          const rad = s.mirrorAngle * (Math.PI / 180);
          const offX = Math.cos(rad) * s.mirrorDistance;
          const offY = Math.sin(rad) * s.mirrorDistance;
          let shadowAlpha = s.mirrorOpacity / 100;
          if (!s.mirrorFixedOpacity) {
            shadowAlpha *= finalOpacity;
          } else if (s.audioReactionMode === 'Immerse') {
            const sampleHop = objects.current[Math.floor(objCount / 2)]?.hop || 0;
            shadowAlpha *= (1 - Math.min(sampleHop / 2, 1));
          }
          ctx.fillStyle = `hsla(${s.mirrorHue}, ${s.mirrorSaturation}%, ${s.mirrorBrightness}%, ${shadowAlpha})`;
          ctx.font = `900 ${mainFontSize}px '${font}'`;
          ctx.fillText(mainText, offX, offY);
          ctx.restore();
        }

        ctx.fillStyle = textFillStyle;
        if (mainText) {
          ctx.font = `900 ${mainFontSize}px '${font}'`;
          ctx.fillText(mainText, 0, 0);
        }
        if (s.subTextOverlay) {
          const subFontSize = Math.max(14, mainFontSize * 0.1);
          const subY = (mainFontSize * 0.55) + 10;
          ctx.font = `700 ${subFontSize}px '${font}'`;
          ctx.fillText(s.subTextOverlay, 0, subY);
        }
        ctx.restore();
      }
      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isMobile, opticalAr, calmMotion, demoPulse, entered, immersiveMode]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handlePointerDown = (e) => {
    pointerDownRef.current = true;
    spawnInteractiveImpulse(e.clientX, e.clientY, 0.95);
  };
  const handlePointerMove = (e) => {
    if (!pointerDownRef.current) return;
    if (Math.random() > 0.65) spawnInteractiveImpulse(e.clientX, e.clientY, 0.55);
  };
  const handlePointerUp = () => { pointerDownRef.current = false; };

  return React.createElement("div", { className: "relative w-full h-full" },
    immersiveMode && React.createElement(ImmersiveXR, {
      settings: settings,
      analyserRef: analyserRef,
      dataArrayRef: dataArrayRef,
      audioEnabled: audioEnabled,
      startAudio: startAudio,
      stopAudio: stopAudio,
      demoPulse: demoPulse,
      setDemoPulse: setDemoPulse,
      calmMotion: calmMotion,
      cycleMode: cycleMode,
      onToggleCycle: onToggleCycle,
      onExit: () => setImmersiveMode(false)
    }),

    React.createElement("canvas", {
      ref: canvasRef,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
      className: `block w-full h-full touch-none cursor-crosshair ${immersiveMode ? 'hidden' : ''}`
    }),

    // Compact Single-Row Spatial Top Bar (fades gracefully on idle; hidden while in 360° Immersive View)
    entered && !immersiveMode && React.createElement("header", {
      className: `fixed top-3 left-3 right-3 sm:top-5 sm:left-5 sm:right-5 z-40 flex items-center justify-between gap-2 pointer-events-none transition-opacity duration-500 ${uiVisible ? 'opacity-100' : 'opacity-0'}`
    },
      React.createElement("div", { className: "flex items-center gap-2 pointer-events-auto" },
        !audioEnabled
          ? React.createElement("button", {
              type: "button",
              onClick: startAudio,
              className: "pill-btn !bg-rose-950/85 !border-rose-400/70 text-rose-100 hover:!bg-rose-800/80",
              title: "Enable Live Microphone (M)"
            },
              React.createElement(MicOff, { size: 15 }),
              React.createElement("span", null, "Mic Off")
            )
          : React.createElement("button", {
              type: "button",
              onClick: stopAudio,
              className: "pill-btn !bg-emerald-950/80 !border-emerald-400/70 text-emerald-300",
              title: "Stop Microphone (M)"
            },
              React.createElement(Mic, { size: 15 }),
              React.createElement("span", null, "Live Mic")
            ),

        !audioEnabled && React.createElement("button", {
          type: "button",
          onClick: () => setDemoPulse(prev => !prev),
          "aria-pressed": demoPulse,
          className: "pill-btn",
          title: "Toggle ambient demo pulse (no mic required)"
        },
          React.createElement(Waves, { size: 15 }),
          React.createElement("span", { className: "hidden sm:inline" }, demoPulse ? "Pulse: ON" : "Pulse: OFF")
        )
      ),

      React.createElement("nav", {
        className: "spatial-glass rounded-full p-1 flex items-center gap-1 pointer-events-auto",
        "aria-label": "Display & Comfort Options"
      },
        React.createElement("button", {
          type: "button",
          onClick: () => setImmersiveMode(true),
          className: "pill-btn !min-h-[32px] !px-2.5 !text-[11px] whitespace-nowrap !bg-cyan-500/25 !border-cyan-400/75 text-cyan-100 hover:!bg-cyan-400/35",
          title: "Enter 360° Immersive VR & Passthrough AR Mode"
        },
          React.createElement(Glasses, { size: 13 }),
          React.createElement("span", null, "VR 360°")
        ),
        React.createElement("button", {
          type: "button",
          onClick: () => setOpticalAr(prev => !prev),
          "aria-pressed": opticalAr,
          className: "pill-btn !min-h-[32px] !px-2 sm:!px-2.5 !text-[11px] whitespace-nowrap",
          title: "Pure-black transparent background for XREAL Aura optical AR (O)"
        }, "Aura", React.createElement("span", { className: "hidden sm:inline" }, " AR")),
        React.createElement("button", {
          type: "button",
          onClick: () => setCalmMotion(prev => !prev),
          "aria-pressed": calmMotion,
          className: "pill-btn !min-h-[32px] !px-2 sm:!px-2.5 !text-[11px] whitespace-nowrap",
          title: "Gentler physics & ripple speed (R)"
        }, "Calm"),
        React.createElement("button", {
          type: "button",
          onClick: onToggleCycle,
          "aria-pressed": cycleMode,
          className: "pill-btn !min-h-[32px] !px-2 sm:!px-2.5 !text-[11px] whitespace-nowrap",
          title: "Immerse mode, hide text, and organically drift hues, saturation & brightness at varying speeds (Y)"
        },
          React.createElement(RefreshCw, {
            size: 12,
            className: cycleMode ? "animate-spin" : "",
            style: cycleMode ? { animationDuration: '6s' } : undefined
          }),
          React.createElement("span", null, "Cycle")
        ),
        React.createElement("button", {
          type: "button",
          onClick: toggleFullscreen,
          className: "pill-btn !min-h-[32px] !px-2 sm:!px-2.5",
          "aria-label": isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen",
          title: "Toggle Fullscreen (F)"
        }, isFullscreen ? React.createElement(Minimize2, { size: 14 }) : React.createElement(Maximize2, { size: 14 }))
      )
    ),

    entered && micPermission === 'denied' && React.createElement("div", {
      role: "status",
      "aria-live": "polite",
      className: `spatial-glass fixed top-16 left-3 sm:left-5 z-40 max-w-xs px-3.5 py-2.5 rounded-2xl border-rose-400/60 text-rose-100 text-xs transition-opacity duration-500 ${uiVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`
    }, "Microphone unavailable — Pulse & Touch mode is active so you can still tap or drag for ripples.")
  );
};
