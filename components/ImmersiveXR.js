import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Eye, EyeOff, LogOut, Mic, MicOff, Waves, RefreshCw } from 'lucide-react';

// =============================================================================
// 360° Spherical Dot Distribution Helpers
// =============================================================================
function buildSphereDots(layoutMode) {
  const dots = [];
  const radius = 4.4;

  if (layoutMode === 'Vector') {
    const elevSteps = 22;
    const azimBase = 48;
    for (let e = 1; e < elevSteps; e++) {
      const phi = (e / elevSteps) * Math.PI;
      const sinPhi = Math.sin(phi);
      const cosPhi = Math.cos(phi);
      const ringCount = Math.max(8, Math.round(azimBase * sinPhi));
      for (let a = 0; a < ringCount; a++) {
        const theta = (a / ringCount) * Math.PI * 2;
        const dir = new THREE.Vector3(
          sinPhi * Math.cos(theta),
          cosPhi,
          sinPhi * Math.sin(theta)
        ).normalize();
        dots.push({
          dir,
          baseRadius: radius,
          baseScale: 0.084 + sinPhi * 0.044, // 2x sphere size in immersive view
          hop: 0,
          hopVel: 0,
        });
      }
    }
  } else {
    const count = 900;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      const dir = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r).normalize();
      dots.push({
        dir,
        baseRadius: radius,
        baseScale: 0.112, // 2x sphere size in immersive view
        hop: 0,
        hopVel: 0,
      });
    }
  }
  return dots;
}

// =============================================================================
// Volumetric 3D Extruded Word Textures (Front Face + Side/Depth Extrusion Core)
// Supports ALL Google Fonts + custom colors + mirror shadow at 90 FPS!
// =============================================================================
function drawWordCanvases(frontCanvas, extrudeCanvas, s, passthrough) {
  const drawLayer = (canvas, isExtrudeCore) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const mainText = (s.textOverlay || '').trim();
    const subText = (s.subTextOverlay || '').trim();
    if (!mainText && !subText) return;

    const cx = w / 2;
    const cy = h / 2;
    const font = s.fontFamily || 'Space Grotesk';

    ctx.save();
    ctx.translate(cx, cy);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    let mainFontSize = h * 0.48;
    if (mainText) {
      ctx.font = `900 ${mainFontSize}px '${font}', sans-serif`;
      const measured = ctx.measureText(mainText).width;
      if (measured > w * 0.84) {
        mainFontSize *= (w * 0.84) / measured;
      }
    }

    // Highlight band on front face only (skipped if default black in Passthrough)
    if (!isExtrudeCore && s.textHighlight && !(passthrough && s.textHighlightMode !== 'Custom')) {
      ctx.save();
      const bandH = mainFontSize + (s.textHighlightPadding || 12) * 1.4;
      const rectY = -(bandH / 2) + (s.textHighlightYOffset || 0);
      if (s.textHighlightMode === 'Custom') {
        const alpha = (s.textHighlightOpacity ?? 100) / 100;
        ctx.fillStyle = `hsla(${s.textHighlightHue}, ${s.textHighlightSaturation}%, ${s.textHighlightBrightness}%, ${alpha})`;
      } else {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      }
      ctx.fillRect(-w * 0.46, rectY, w * 0.92, bandH);
      if (s.textHighlightBorder) {
        ctx.lineWidth = 8;
        ctx.strokeStyle = `hsl(${s.textHighlightBorderHue}, ${s.textHighlightBorderSaturation}%, ${s.textHighlightBorderBrightness}%)`;
        ctx.beginPath();
        ctx.moveTo(-w * 0.46, rectY);
        ctx.lineTo(w * 0.46, rectY);
        ctx.moveTo(-w * 0.46, rectY + bandH);
        ctx.lineTo(w * 0.46, rectY + bandH);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (isExtrudeCore) {
      // Rich sculpted side-wall / extrusion core color (uses mirror shadow hue or luminous deep accent)
      if (s.mirrorShadow) {
        ctx.fillStyle = `hsl(${s.mirrorHue}, ${Math.max(55, s.mirrorSaturation)}%, ${Math.max(24, Math.min(52, s.mirrorBrightness))}%)`;
      } else if (s.customTextOverlayColor) {
        ctx.fillStyle = `hsl(${s.textOverlayHue}, ${s.textOverlaySaturation}%, ${Math.max(18, s.textOverlayBrightness * 0.55)}%)`;
      } else {
        ctx.fillStyle = `hsl(${(s.baseHue + s.audioHueShift) % 360}, 85%, 42%)`;
      }
      // Slight thicker stroke on extrusion slices creates a crisp physical bevel edge!
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(6, mainFontSize * 0.04);
      ctx.strokeStyle = ctx.fillStyle;
    } else {
      // Crisp lit front face with subtle luminous rim
      if (s.customTextOverlayColor) {
        ctx.fillStyle = `hsl(${s.textOverlayHue}, ${s.textOverlaySaturation}%, ${s.textOverlayBrightness}%)`;
      } else {
        const useLightText = passthrough || (s.backgroundBrightness < 55);
        ctx.fillStyle = useLightText ? '#ffffff' : '#0b0f1a';
      }
      ctx.shadowColor = s.mirrorShadow
        ? `hsla(${s.mirrorHue}, ${s.mirrorSaturation}%, ${s.mirrorBrightness}%, 0.75)`
        : 'rgba(34, 211, 238, 0.55)';
      ctx.shadowBlur = passthrough ? 20 : 12;
    }

    if (mainText) {
      ctx.font = `900 ${mainFontSize}px '${font}', sans-serif`;
      if (isExtrudeCore) ctx.strokeText(mainText, 0, subText ? -mainFontSize * 0.08 : 0);
      ctx.fillText(mainText, 0, subText ? -mainFontSize * 0.08 : 0);
    }
    if (subText) {
      const subSize = Math.max(28, mainFontSize * 0.22);
      ctx.font = `700 ${subSize}px '${font}', sans-serif`;
      if (isExtrudeCore) {
        ctx.lineWidth = Math.max(3, subSize * 0.06);
        ctx.strokeText(subText, 0, mainText ? mainFontSize * 0.56 : 0);
      }
      ctx.fillText(subText, 0, mainText ? mainFontSize * 0.56 : 0);
    }
    ctx.restore();
  };

  drawLayer(frontCanvas, false);
  drawLayer(extrudeCanvas, true);
}

// =============================================================================
// True 3D Extruded Word Instance Factory (12-Layer Sculpted Depth Stack)
// =============================================================================
function create3DWordInstance(planeGeo, frontTex, extrudeTex) {
  const root = new THREE.Group();
  const layersGroup = new THREE.Group();
  root.add(layersGroup);

  const DEPTH_SLICES = 11;
  const TOTAL_DEPTH = 0.16; // Real 16 cm stereoscopic 3D extrusion thickness!
  const materials = [];

  // Rear-to-front stepped extrusion core slices (progressive shading for genuine 3D bevel depth)
  for (let i = 0; i < DEPTH_SLICES; i++) {
    const t = i / (DEPTH_SLICES - 1); // 0 (back) -> 1 (just behind front)
    const shade = 0.36 + t * 0.54;
    const mat = new THREE.MeshBasicMaterial({
      map: extrudeTex,
      color: new THREE.Color(shade, shade, shade),
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const slice = new THREE.Mesh(planeGeo, mat);
    slice.position.z = -TOTAL_DEPTH + t * (TOTAL_DEPTH - 0.012);
    // Subtle bevel taper on back/front edges
    const bevelScale = 1.0 + (1 - t) * 0.014;
    slice.scale.set(bevelScale, bevelScale, 1);
    layersGroup.add(slice);
    materials.push({ mat, baseAlpha: 0.88 });
  }

  // Front crisp illuminated face
  const frontMat = new THREE.MeshBasicMaterial({
    map: frontTex,
    transparent: true,
    opacity: 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const frontMesh = new THREE.Mesh(planeGeo, frontMat);
  frontMesh.position.z = 0.004;
  layersGroup.add(frontMesh);
  materials.push({ mat: frontMat, baseAlpha: 1.0 });

  return {
    root,
    layersGroup,
    materials,
    dir: new THREE.Vector3(0, 0, -1),
    distance: 2.65,
    tiltYaw: 0,
    tiltPitch: 0,
    swayPhase: Math.random() * Math.PI * 2,
    opacity: 1.0,
    popScale: 1.0,
    baseScale: 1.0,
    active: false,
  };
}

// =============================================================================
// Lightweight 3D Spatial Button Helper (for In-Headset Passthrough / Exit Bar)
// =============================================================================
function makeSpatialButtonMesh(label, bgHex, borderHex, textHex = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 140;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const paint = (nextLabel, nextBg, nextBorder, nextText = '#ffffff') => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 512, 140);
    ctx.fillStyle = nextBg;
    ctx.strokeStyle = nextBorder;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(8, 8, 496, 124, 62);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = nextText;
    ctx.font = "700 44px 'Space Grotesk', system-ui, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nextLabel, 256, 72);
    tex.needsUpdate = true;
  };

  paint(label, bgHex, borderHex, textHex);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.088),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
  );
  mesh.userData = { paint, tex };
  return mesh;
}

// =============================================================================
// ImmersiveXR Component (360° WebXR VR + Passthrough AR + 3D Extruded Words)
// =============================================================================
export const ImmersiveXR = ({
  settings,
  analyserRef,
  dataArrayRef,
  audioEnabled,
  startAudio,
  stopAudio,
  demoPulse,
  setDemoPulse,
  calmMotion,
  cycleMode,
  onToggleCycle,
  onExit,
}) => {
  const mountRef = useRef(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const calmMotionRef = useRef(calmMotion);
  calmMotionRef.current = calmMotion;
  const demoPulseRef = useRef(demoPulse);
  demoPulseRef.current = demoPulse;

  const [passthrough, setPassthrough] = useState(false);
  const passthroughRef = useRef(false);
  passthroughRef.current = passthrough;

  const [xrState, setXrState] = useState('checking');
  const [statusNote, setStatusNote] = useState('Drag to look 360° · Audio peaks spawn 3D words around you · P for Passthrough');
  const [hudShown, setHudShown] = useState(true);

  const rendererRef = useRef(null);
  const sessionRef = useRef(null);
  const spawnRippleAtGazeRef = useRef(() => {});
  const togglePassthroughRef = useRef(() => {});
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  togglePassthroughRef.current = () => {
    setPassthrough((prev) => !prev);
  };

  useEffect(() => {
    let active = true;
    const probeXR = async () => {
      if (!navigator.xr || typeof navigator.xr.isSessionSupported !== 'function') {
        if (active) setXrState('desktop_360');
        return;
      }
      try {
        if (await navigator.xr.isSessionSupported('immersive-ar')) {
          if (active) setXrState('ready_ar');
          return;
        }
        if (await navigator.xr.isSessionSupported('immersive-vr')) {
          if (active) setXrState('ready_vr');
          return;
        }
      } catch (e) { /* fallback */ }
      if (active) setXrState('desktop_360');
    };
    probeXR();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 40);
    camera.position.set(0, 1.5, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.xr.enabled = true;
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Studio Lighting for true volumetric 3D shaded spheres (lightweight, zero shadow-map cost)
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 1.35);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff8ee, 1.85);
    keyLight.position.set(4, 7, 5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x67e8f9, 0.95);
    rimLight.position.set(-5, -3, -4);
    scene.add(rimLight);

    // 1. 360° Environment Sky-Dome (Hidden when Passthrough is ON)
    const domeGeo = new THREE.SphereGeometry(14, 36, 24);
    const domeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#0c1224'),
      side: THREE.BackSide,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(domeGeo, domeMat);
    scene.add(skyDome);

    // 2. 360° Surrounding Shaded 3D Sphere Matrix (InstancedMesh)
    let dots = buildSphereDots(settingsRef.current.layoutMode);
    let currentLayout = settingsRef.current.layoutMode;

    const dotGeo = new THREE.SphereGeometry(1, 18, 14);
    const dotMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.26,
      metalness: 0.22,
    });
    let dotInstanced = new THREE.InstancedMesh(dotGeo, dotMat, dots.length);
    dotInstanced.frustumCulled = false;
    scene.add(dotInstanced);

    const rebuildDotsIfNeeded = (nextLayout) => {
      if (nextLayout === currentLayout) return;
      currentLayout = nextLayout;
      scene.remove(dotInstanced);
      dotInstanced.dispose();
      dots = buildSphereDots(nextLayout);
      dotInstanced = new THREE.InstancedMesh(dotGeo, dotMat, dots.length);
      dotInstanced.frustumCulled = false;
      scene.add(dotInstanced);
    };

    // 3. Expanding 3D Gaze Ripple Halo Rings
    const haloGroup = new THREE.Group();
    scene.add(haloGroup);
    const haloGeo = new THREE.RingGeometry(0.95, 1.0, 48);

    // 4. Pool of True 3D Extruded Sculptural Words (Spawning in random 360° spots on audio peaks!)
    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = 1280;
    frontCanvas.height = 480;
    const frontTex = new THREE.CanvasTexture(frontCanvas);
    frontTex.colorSpace = THREE.SRGBColorSpace;

    const extrudeCanvas = document.createElement('canvas');
    extrudeCanvas.width = 1280;
    extrudeCanvas.height = 480;
    const extrudeTex = new THREE.CanvasTexture(extrudeCanvas);
    extrudeTex.colorSpace = THREE.SRGBColorSpace;

    const wordPlaneGeo = new THREE.PlaneGeometry(2.35, 0.88);
    const MAX_3D_WORDS = 4;
    const wordPool = [];
    for (let i = 0; i < MAX_3D_WORDS; i++) {
      const wObj = create3DWordInstance(wordPlaneGeo, frontTex, extrudeTex);
      wObj.root.visible = false;
      scene.add(wObj.root);
      wordPool.push(wObj);
    }

    // Activate word #0 right ahead of initial view at subtle sculptural angle so 3D depth is visible immediately
    wordPool[0].active = true;
    wordPool[0].dir.set(0, 0.04, -1).normalize();
    wordPool[0].distance = 2.65;
    wordPool[0].tiltYaw = 0.22;
    wordPool[0].tiltPitch = -0.06;
    wordPool[0].opacity = 1.0;
    wordPool[0].baseScale = 1.0;

    let nextWordCursor = 1;
    let lastWordSig = '';
    let lastPeakWordSpawn = 0;

    const spawn3DWordAtRandom360 = (camDirNow, peakStrength = 0.8) => {
      const slot = wordPool[nextWordCursor % MAX_3D_WORDS];
      nextWordCursor = (nextWordCursor + 1) % MAX_3D_WORDS;

      // Full 360° spherical placement around the user (comfortable elevation band -20° to +35°)
      // Slightly favors having a mix across the whole room so turning reveals floating 3D typography everywhere
      const azimuth = Math.random() * Math.PI * 2;
      const elev = THREE.MathUtils.degToRad(-20 + Math.random() * 55);
      const cosE = Math.cos(elev);
      const dir = new THREE.Vector3(
        Math.sin(azimuth) * cosE,
        Math.sin(elev),
        -Math.cos(azimuth) * cosE
      ).normalize();

      // Avoid stacking right on top of another active word
      for (let attempt = 0; attempt < 6; attempt++) {
        const tooClose = wordPool.some((other) => other !== slot && other.active && other.dir.dot(dir) > 0.84);
        if (!tooClose) break;
        const a2 = Math.random() * Math.PI * 2;
        dir.set(Math.sin(a2) * cosE, Math.sin(elev), -Math.cos(a2) * cosE).normalize();
      }

      slot.active = true;
      slot.dir.copy(dir);
      slot.distance = 2.15 + Math.random() * 1.45; // 2.15m -> 3.60m real 3D depth variety
      // Sculptural oblique angle so viewers immediately appreciate the 16 cm 3D extruded thickness!
      slot.tiltYaw = (Math.random() < 0.5 ? -1 : 1) * (0.18 + Math.random() * 0.24);
      slot.tiltPitch = (Math.random() - 0.5) * 0.18;
      slot.baseScale = 0.82 + Math.min(0.42, peakStrength * 0.42);
      slot.popScale = 1.24;
      slot.opacity = 1.0;
      slot.swayPhase = Math.random() * Math.PI * 2;
    };

    const reigniteAllWords = (boostPop = false) => {
      for (const wObj of wordPool) {
        if (!wObj.active) continue;
        wObj.opacity = 1.0;
        if (boostPop) wObj.popScale = Math.max(wObj.popScale, 1.12);
      }
    };

    // 5. Ergonomic Floating 3D Orbiter Bar (In-Headset Passthrough / Pulse / Exit)
    const xrOrbiter = new THREE.Group();
    xrOrbiter.visible = false;
    const btnPass = makeSpatialButtonMesh('PASSTHROUGH: OFF', 'rgba(15, 23, 42, 0.88)', '#22d3ee', '#e2f8ff');
    btnPass.position.set(-0.35, 0, 0);
    btnPass.userData.action = 'passthrough';

    const btnPulse = makeSpatialButtonMesh('PULSE AT GAZE', 'rgba(15, 23, 42, 0.88)', '#a855f7', '#f5d0fe');
    btnPulse.position.set(0, 0, 0);
    btnPulse.userData.action = 'pulse';

    const btnExit = makeSpatialButtonMesh('EXIT VR', 'rgba(127, 29, 29, 0.88)', '#fb7185', '#ffe4e6');
    btnExit.position.set(0.35, 0, 0);
    btnExit.userData.action = 'exit';

    xrOrbiter.add(btnPass, btnPulse, btnExit);
    scene.add(xrOrbiter);
    const xrButtons = [btnPass, btnPulse, btnExit];
    let lastPassButtonState = null;

    // WebXR Controller Ray Pointers
    const rayLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -2.2),
    ]);
    const rayLineMat = new THREE.LineBasicMaterial({ color: '#38f8ff', transparent: true, opacity: 0.55 });
    const controller0 = renderer.xr.getController(0);
    const controller1 = renderer.xr.getController(1);
    controller0.add(new THREE.Line(rayLineGeo, rayLineMat));
    controller1.add(new THREE.Line(rayLineGeo, rayLineMat));
    scene.add(controller0, controller1);

    // 6. Active Gaze-Originated 360° Ripples & Peak Triggers
    const xrRipples = [];
    let lastNoiseTime = performance.now();
    let lastRippleSpawnTime = 0;
    let lastDemoBeat = 0;

    const getLiveCamera = () => (renderer.xr.isPresenting ? renderer.xr.getCamera(camera) : camera);

    const spawnGazeRipple = (strength = 0.85, isPeakTrigger = false) => {
      const now = performance.now();
      lastNoiseTime = now;
      reigniteAllWords(true);

      const activeCam = getLiveCamera();
      const gazeDir = new THREE.Vector3();
      activeCam.getWorldDirection(gazeDir);
      gazeDir.normalize();

      // If audio hits peak level (or manual Pulse), pop a sculptural 3D extruded word at a random 360° spot!
      const peakMinGap = calmMotionRef.current ? 1200 : 680;
      if ((isPeakTrigger || strength >= 0.42) && now - lastPeakWordSpawn >= peakMinGap) {
        lastPeakWordSpawn = now;
        spawn3DWordAtRandom360(gazeDir, strength);
      }

      const s = settingsRef.current;
      const hue = s.customEffectColor ? s.effectHue : (s.baseHue + s.audioHueShift) % 360;
      const haloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color().setHSL(hue / 360, Math.min(1, s.objectSaturation / 100), 0.65),
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloGroup.add(haloMesh);

      xrRipples.push({
        originDir: gazeDir,
        angle: 0.02,
        strength,
        haloMesh,
        haloMat,
      });
    };
    spawnRippleAtGazeRef.current = (str = 0.95) => spawnGazeRipple(str, true);

    // WebXR Controller Trigger / Select Raycasting
    const raycaster = new THREE.Raycaster();
    const tempMatrix = new THREE.Matrix4();

    const handleControllerSelect = (event) => {
      const ctrl = event.target;
      tempMatrix.identity().extractRotation(ctrl.matrixWorld);
      raycaster.ray.origin.setFromMatrixPosition(ctrl.matrixWorld);
      raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);

      if (xrOrbiter.visible) {
        const hits = raycaster.intersectObjects(xrButtons, false);
        if (hits.length > 0) {
          const action = hits[0].object.userData.action;
          if (action === 'passthrough') togglePassthroughRef.current();
          else if (action === 'pulse') spawnGazeRipple(0.95, true);
          else if (action === 'exit') {
            sessionRef.current?.end?.().catch(() => {});
            onExitRef.current();
          }
          return;
        }
      }
      spawnGazeRipple(0.92, true);
    };

    controller0.addEventListener('selectstart', handleControllerSelect);
    controller1.addEventListener('selectstart', handleControllerSelect);

    // Desktop 360° Drag-to-Look Fallback
    let yaw = 0;
    let pitch = 0;
    let dragging = false;
    let dragMoved = false;
    let lastPtrX = 0;
    let lastPtrY = 0;

    const onPointerDown = (e) => {
      if (renderer.xr.isPresenting) return;
      dragging = true;
      dragMoved = false;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    };
    const onPointerMove = (e) => {
      if (!dragging || renderer.xr.isPresenting) return;
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      if (Math.hypot(dx, dy) > 4) dragMoved = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      yaw -= dx * 0.005;
      pitch = THREE.MathUtils.clamp(pitch - dy * 0.0045, -1.35, 1.35);
    };
    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      if (!dragMoved && !renderer.xr.isPresenting) {
        spawnGazeRipple(0.92, true);
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (renderer.xr.isPresenting) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    const onKeyDown = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        spawnGazeRipple(0.95, true);
      } else if (e.key.toLowerCase() === 'p') {
        togglePassthroughRef.current();
      } else if (e.key === 'Escape') {
        sessionRef.current?.end?.().catch(() => {});
        onExitRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const camPos = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    const orbiterDirSmooth = new THREE.Vector3(0, 0, -1);
    const prevXrButtons = {};
    let lastFrameTime = performance.now();
    let orbiterHiddenByGrip = false;

    renderer.setAnimationLoop(() => {
      const now = performance.now();
      const dt = Math.min(Math.max((now - lastFrameTime) / 1000, 0.001), 0.05);
      lastFrameTime = now;

      const s = settingsRef.current;
      const calm = calmMotionRef.current;
      const isPass = passthroughRef.current;
      const isPresenting = renderer.xr.isPresenting;

      rebuildDotsIfNeeded(s.layoutMode);

      if (!isPresenting) {
        camera.rotation.order = 'YXZ';
        camera.rotation.y = yaw;
        camera.rotation.x = pitch;
      }

      const activeCam = getLiveCamera();
      activeCam.getWorldPosition(camPos);
      activeCam.getWorldDirection(camDir);
      camDir.normalize();

      if (isPresenting) {
        const session = renderer.xr.getSession();
        if (session && session.inputSources) {
          for (const src of session.inputSources) {
            const gp = src.gamepad;
            if (!gp || !gp.buttons) continue;
            const edge = (pressed, key, fn) => {
              if (pressed && !prevXrButtons[key]) fn();
              prevXrButtons[key] = !!pressed;
            };
            edge(gp.buttons[4]?.pressed, `${src.handedness}_ax`, () => togglePassthroughRef.current());
            edge(gp.buttons[5]?.pressed, `${src.handedness}_by`, () => onToggleCycle());
            edge(gp.buttons[1]?.pressed, `${src.handedness}_grip`, () => {
              orbiterHiddenByGrip = !orbiterHiddenByGrip;
            });
          }
        }
      }

      if (lastPassButtonState !== isPass) {
        lastPassButtonState = isPass;
        btnPass.userData.paint(
          isPass ? 'PASSTHROUGH: ON' : 'PASSTHROUGH: OFF',
          isPass ? 'rgba(6, 182, 212, 0.92)' : 'rgba(15, 23, 42, 0.88)',
          isPass ? '#ffffff' : '#22d3ee',
          isPass ? '#041019' : '#e2f8ff'
        );
      }

      skyDome.position.copy(camPos);
      dotInstanced.position.copy(camPos);
      haloGroup.position.copy(camPos);

      skyDome.visible = !isPass;
      if (!isPass) {
        domeMat.color.setHSL(s.backgroundColor / 360, 0.5, Math.max(0.02, s.backgroundBrightness / 100));
      }

      // Sample Live Mic Audio or Demo Pulse
      let volume = 0;
      let normalizedVol = 0;
      let isLoud = false;
      let isPeak = false;

      if (analyserRef.current && dataArrayRef.current) {
        analyserRef.current.getByteFrequencyData(dataArrayRef.current);
        let sum = 0;
        let maxBin = 0;
        const arr = dataArrayRef.current;
        for (let i = 0; i < arr.length; i++) {
          sum += arr[i];
          if (arr[i] > maxBin) maxBin = arr[i];
        }
        const avg = sum / arr.length;
        volume = Math.min(avg * s.audioGain, 255);
        normalizedVol = volume / 255;
        const peakLevel = Math.min((maxBin * 0.45 + avg * 0.55) * s.audioGain, 255) / 255;
        if (volume > 24) isLoud = true;
        if (peakLevel >= 0.42 || normalizedVol >= 0.36) isPeak = true;
      } else if (demoPulseRef.current) {
        const beatMs = calm ? 1850 : 1200;
        if (now - lastDemoBeat > beatMs) {
          lastDemoBeat = now;
          isLoud = true;
          isPeak = true;
          normalizedVol = calm ? 0.56 : 0.82;
        }
      }

      if (isLoud) {
        lastNoiseTime = now;
        const minGapMs = calm ? 360 : 180;
        if (now - lastRippleSpawnTime >= minGapMs && xrRipples.length < 10) {
          lastRippleSpawnTime = now;
          spawnGazeRipple(normalizedVol, isPeak);
        } else {
          reigniteAllWords(isPeak);
          if (isPeak && now - lastPeakWordSpawn >= (calm ? 1200 : 680)) {
            lastPeakWordSpawn = now;
            spawn3DWordAtRandom360(camDir, normalizedVol);
          }
        }
      }

      const silenceSec = (now - lastNoiseTime) / 1000;
      const idleShrink = 1 - 0.35 * Math.min(silenceSec / 8.0, 1);

      // Advance 360° gaze-originated ripples
      const angularSpeed = calm ? 1.05 : 1.75;
      const ringBandWidth = s.audioReactionMode === 'Wave' ? 0.42 : 0.24;

      for (let i = xrRipples.length - 1; i >= 0; i--) {
        const rip = xrRipples[i];
        rip.angle += (angularSpeed + rip.strength * (calm ? 0.35 : 0.75)) * dt;

        if (rip.angle < Math.PI - 0.06) {
          const ringDist = 4.25 * Math.cos(rip.angle);
          const ringRad = Math.max(0.05, 4.25 * Math.sin(rip.angle));
          rip.haloMesh.position.copy(rip.originDir).multiplyScalar(ringDist);
          rip.haloMesh.lookAt(camPos);
          rip.haloMesh.scale.setScalar(ringRad);
          rip.haloMat.opacity = Math.max(0, (1 - rip.angle / Math.PI) * 0.55 * rip.strength);
        } else {
          haloGroup.remove(rip.haloMesh);
          rip.haloMat.dispose();
          xrRipples.splice(i, 1);
        }
      }

      // Update 360° Spherical Dot Matrix
      const stiffness = calm ? 14 : 24;
      const damping = calm ? 4.2 : 5.2;
      const baseHue = s.baseHue;
      const bgHue = s.backgroundColor;
      const bgLight = isPass ? 0 : s.backgroundBrightness;
      const baseSat = s.objectSaturation / 100;
      const baseLight = isPass ? 0.54 : 0.38;

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const acc = -stiffness * d.hop - damping * d.hopVel;
        d.hopVel += acc * dt;

        for (let rIdx = 0; rIdx < xrRipples.length; rIdx++) {
          const rip = xrRipples[rIdx];
          const cosAng = THREE.MathUtils.clamp(d.dir.dot(rip.originDir), -1, 1);
          const ang = Math.acos(cosAng);
          const diff = Math.abs(ang - rip.angle);
          if (diff < ringBandWidth) {
            const proximity = 1 - diff / ringBandWidth;
            d.hopVel += rip.strength * proximity * (calm ? 11 : 19) * dt;
          }
        }

        d.hop += d.hopVel * dt;
        if (d.hop < 0) {
          d.hop = 0;
          d.hopVel *= -0.45;
        }
        const safeHop = Math.min(d.hop, calm ? 2.8 : 4.6);
        const hopFactor = Math.min(safeHop / 1.8, 1);

        const rPos = d.baseRadius - safeHop * 0.24;
        dummy.position.set(d.dir.x * rPos, d.dir.y * rPos, d.dir.z * rPos);
        dummy.scale.setScalar(d.baseScale * idleShrink * (1 + safeHop * 0.36));
        dummy.updateMatrix();
        dotInstanced.setMatrixAt(i, dummy.matrix);

        if (s.audioReactionMode === 'Immerse') {
          const t = Math.min(hopFactor * 1.4, 1);
          if (isPass) {
            const h = ((baseHue + s.audioHueShift * t) % 360) / 360;
            tmpColor.setHSL(h, baseSat, Math.max(0.18, baseLight * (1 - t * 0.55)));
          } else {
            const h = (baseHue + (bgHue - baseHue) * t) / 360;
            const sat = baseSat + (0.5 - baseSat) * t;
            const lig = baseLight + (bgLight / 100 - baseLight) * t;
            tmpColor.setHSL(((h % 1) + 1) % 1, sat, lig);
          }
        } else {
          let currentHue = baseHue;
          if (s.customEffectColor) {
            let diff = s.effectHue - baseHue;
            while (diff < -180) diff += 360;
            while (diff > 180) diff -= 360;
            currentHue = (baseHue + diff * Math.min(hopFactor * 1.4, 1) + 360) % 360;
          } else {
            currentHue = (baseHue + s.audioHueShift * hopFactor) % 360;
          }
          const sat = Math.min(1, baseSat + hopFactor * 0.4);
          const lig = Math.min(0.92, baseLight + hopFactor * (s.audioBrightnessBoost / 100));
          tmpColor.setHSL(currentHue / 360, sat, lig);
        }
        dotInstanced.setColorAt(i, tmpColor);
      }

      dotInstanced.instanceMatrix.needsUpdate = true;
      if (dotInstanced.instanceColor) dotInstanced.instanceColor.needsUpdate = true;

      // Refresh shared 3D extruded word textures only when text/style/passthrough changes
      const wordSig = [
        s.textOverlay, s.subTextOverlay, s.fontFamily, s.customTextOverlayColor,
        s.textOverlayHue, s.textOverlaySaturation, s.textOverlayBrightness,
        s.mirrorShadow, s.mirrorHue, s.mirrorSaturation, s.mirrorBrightness,
        s.baseHue, s.audioHueShift, s.textHighlight, s.textHighlightMode,
        s.textHighlightHue, s.textHighlightSaturation, s.textHighlightBrightness, s.textHighlightOpacity,
        s.textHighlightBorder, s.textHighlightBorderHue, s.backgroundBrightness, isPass
      ].join('|');

      if (wordSig !== lastWordSig) {
        lastWordSig = wordSig;
        drawWordCanvases(frontCanvas, extrudeCanvas, s, isPass);
        frontTex.needsUpdate = true;
        extrudeTex.needsUpdate = true;
      }

      // Update all floating 3D extruded words in 360° space (silence fade + 3D parallax sway!)
      const hasWords = Boolean((s.textOverlay || '').trim() || (s.subTextOverlay || '').trim());
      const fadeRate = 1 / 6.5; // Slow ~6.5s fade during silence after 1.2s hold

      for (const wObj of wordPool) {
        if (!hasWords || !wObj.active) {
          wObj.root.visible = false;
          continue;
        }

        if (silenceSec > 1.2) {
          wObj.opacity = Math.max(0, wObj.opacity - fadeRate * dt);
        }
        wObj.popScale = THREE.MathUtils.lerp(wObj.popScale, 1.0, 1 - Math.exp(-dt * 5.5));

        wObj.root.visible = wObj.opacity > 0.01;
        if (!wObj.root.visible) continue;

        // Place in 360° space relative to viewer position, facing viewer with sculptural 3D oblique sway!
        const floatY = calm ? 0 : Math.sin(now * 0.0014 + wObj.swayPhase) * 0.055;
        wObj.root.position.copy(camPos).addScaledVector(wObj.dir, wObj.distance);
        wObj.root.position.y += floatY;
        wObj.root.lookAt(camPos);

        const swayYaw = calm ? 0 : Math.sin(now * 0.0011 + wObj.swayPhase) * 0.16;
        const swayPitch = calm ? 0 : Math.cos(now * 0.0009 + wObj.swayPhase) * 0.06;
        wObj.layersGroup.rotation.set(wObj.tiltPitch + swayPitch, wObj.tiltYaw + swayYaw, 0);
        wObj.layersGroup.scale.setScalar(wObj.baseScale * wObj.popScale);

        for (const entry of wObj.materials) {
          entry.mat.opacity = wObj.opacity * entry.baseAlpha;
        }
      }

      // Ergonomic In-Headset 3D Orbiter Bar
      xrOrbiter.visible = isPresenting && !orbiterHiddenByGrip;
      if (xrOrbiter.visible) {
        const flatForward = new THREE.Vector3(camDir.x, 0, camDir.z);
        if (flatForward.lengthSq() > 0.001) flatForward.normalize();
        else flatForward.set(0, 0, -1);
        orbiterDirSmooth.lerp(flatForward, 1 - Math.exp(-dt * 1.8)).normalize();
        xrOrbiter.position.copy(camPos).addScaledVector(orbiterDirSmooth, 1.55);
        xrOrbiter.position.y = camPos.y - 0.50;
        xrOrbiter.lookAt(camPos.x, camPos.y - 0.12, camPos.z);
      }

      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      controller0.removeEventListener('selectstart', handleControllerSelect);
      controller1.removeEventListener('selectstart', handleControllerSelect);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);

      if (sessionRef.current) {
        sessionRef.current.end().catch(() => {});
        sessionRef.current = null;
      }

      dotInstanced.dispose();
      dotGeo.dispose();
      dotMat.dispose();
      domeGeo.dispose();
      domeMat.dispose();
      haloGeo.dispose();
      frontTex.dispose();
      extrudeTex.dispose();
      wordPlaneGeo.dispose();
      wordPool.forEach((wObj) => {
        wObj.materials.forEach((m) => m.mat.dispose());
      });
      rayLineGeo.dispose();
      rayLineMat.dispose();
      xrButtons.forEach((b) => {
        b.geometry.dispose();
        b.material.dispose();
        b.userData.tex?.dispose();
      });

      renderer.dispose();
      if (domEl.parentNode) domEl.parentNode.removeChild(domEl);
      rendererRef.current = null;
    };
  }, [analyserRef, dataArrayRef, onToggleCycle]);

  const enterHeadsetSession = async () => {
    const renderer = rendererRef.current;
    if (!renderer || !navigator.xr) return;
    try {
      const arOk = await navigator.xr.isSessionSupported('immersive-ar');
      const mode = arOk ? 'immersive-ar' : 'immersive-vr';
      const session = await navigator.xr.requestSession(mode, {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking']
      });
      sessionRef.current = session;
      session.addEventListener('end', () => {
        sessionRef.current = null;
        setXrState(arOk ? 'ready_ar' : 'ready_vr');
      });
      await renderer.xr.setSession(session);
      setXrState('presenting');
      setStatusNote('In Headset: Trigger = Pulse & 3D Word · A/X = Passthrough · B/Y = Cycle · Grip = Hide Bar');
    } catch (err) {
      console.warn('WebXR session start failed:', err);
      setStatusNote(`Could not enter XR headset session: ${err?.message || 'Unsupported'}`);
    }
  };

  return React.createElement("div", { className: "fixed inset-0 z-30 bg-black" },
    React.createElement("div", { ref: mountRef, className: "w-full h-full cursor-grab active:cursor-grabbing touch-none" }),

    xrState !== 'presenting' && React.createElement("div", {
      className: "fixed top-3 left-3 right-3 sm:top-5 sm:left-5 sm:right-5 z-40 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
    },
      React.createElement("div", { className: "flex items-center gap-2 pointer-events-auto" },
        React.createElement("button", {
          type: "button",
          onClick: onExit,
          className: "pill-btn !bg-rose-950/85 !border-rose-400/70 text-rose-100 hover:!bg-rose-800/80"
        },
          React.createElement(LogOut, { size: 15 }),
          React.createElement("span", null, "Exit 360°")
        ),
        !audioEnabled
          ? React.createElement("button", {
              type: "button",
              onClick: startAudio,
              className: "pill-btn !bg-slate-900/85 !border-slate-500/70 text-slate-100"
            },
              React.createElement(MicOff, { size: 15 }),
              React.createElement("span", null, "Mic Off")
            )
          : React.createElement("button", {
              type: "button",
              onClick: stopAudio,
              className: "pill-btn !bg-emerald-950/85 !border-emerald-400/70 text-emerald-300"
            },
              React.createElement(Mic, { size: 15 }),
              React.createElement("span", null, "Live Mic")
            )
      ),

      React.createElement("nav", {
        className: "spatial-glass rounded-full p-1 flex flex-wrap items-center gap-1 pointer-events-auto",
        "aria-label": "Immersive 360° Controls"
      },
        (xrState === 'ready_ar' || xrState === 'ready_vr') && React.createElement("button", {
          type: "button",
          onClick: enterHeadsetSession,
          className: "pill-btn !min-h-[34px] !px-3 !text-xs font-bold !bg-cyan-500 !text-slate-950 !border-cyan-300 shadow-lg"
        }, xrState === 'ready_ar' ? "Enter Quest / AR Headset" : "Enter VR Headset"),

        React.createElement("button", {
          type: "button",
          onClick: () => setPassthrough((prev) => !prev),
          "aria-pressed": passthrough,
          className: "pill-btn !min-h-[34px] !px-3 !text-xs",
          title: "Hide 360° environment dome so only floating dots, 3D words, and effects are visible (P)"
        },
          passthrough ? React.createElement(Eye, { size: 14 }) : React.createElement(EyeOff, { size: 14 }),
          React.createElement("span", null, passthrough ? "Passthrough: ON" : "Passthrough: OFF")
        ),

        React.createElement("button", {
          type: "button",
          onClick: () => spawnRippleAtGazeRef.current(0.95),
          className: "pill-btn !min-h-[34px] !px-3 !text-xs",
          title: "Emit a 360° ripple and spawn a 3D extruded word (Space / Click)"
        },
          React.createElement(Waves, { size: 14 }),
          React.createElement("span", null, "Pulse")
        ),

        React.createElement("button", {
          type: "button",
          onClick: onToggleCycle,
          "aria-pressed": cycleMode,
          className: "pill-btn !min-h-[34px] !px-2.5 !text-xs"
        },
          React.createElement(RefreshCw, { size: 12, className: cycleMode ? "animate-spin" : "" }),
          React.createElement("span", null, "Cycle")
        )
      )
    ),

    xrState !== 'presenting' && React.createElement("div", {
      className: "fixed inset-0 pointer-events-none flex items-center justify-center z-30"
    },
      React.createElement("div", { className: "w-3 h-3 rounded-full border border-cyan-300/55 bg-cyan-300/15" })
    ),

    xrState !== 'presenting' && hudShown && React.createElement("div", {
      className: "fixed bottom-5 left-1/2 -translate-x-1/2 z-40 spatial-glass rounded-full px-4 py-1.5 text-[11px] font-mono-tech text-cyan-200/90 flex items-center gap-3 max-w-[92vw]"
    },
      React.createElement("span", { className: "truncate" }, statusNote),
      React.createElement("button", {
        type: "button",
        onClick: () => setHudShown(false),
        className: "text-slate-400 hover:text-white text-[10px] uppercase font-bold"
      }, "Hide")
    )
  );
};
