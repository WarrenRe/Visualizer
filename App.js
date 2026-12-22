import React, { useState, useEffect, useCallback } from 'react';
import { Visualizer } from './components/Visualizer.js';
import { Controls } from './components/Controls.js';
import { DEFAULT_SETTINGS } from './constants.js';

const App = () => {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [uiVisible, setUiVisible] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [opticalAr, setOpticalAr] = useState(false);
  const [calmMotion, setCalmMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [entered, setEntered] = useState(false);
  const [launchMode, setLaunchMode] = useState('idle'); // 'idle' | 'mic' | 'demo'

  useEffect(() => {
    document.body.classList.toggle('optical-ar', opticalAr);
  }, [opticalAr]);

  // Wake HUD on mouse, touch, pointer, or keyboard — never auto-hide while Controls drawer is open
  useEffect(() => {
    if (!entered) return;
    let timeoutId;

    const bumpUi = () => {
      setUiVisible(true);
      clearTimeout(timeoutId);
      if (!controlsOpen) {
        timeoutId = setTimeout(() => setUiVisible(false), 5000);
      }
    };

    bumpUi();
    window.addEventListener('mousemove', bumpUi, { passive: true });
    window.addEventListener('pointerdown', bumpUi, { passive: true });
    window.addEventListener('touchstart', bumpUi, { passive: true });
    window.addEventListener('keydown', bumpUi);

    return () => {
      window.removeEventListener('mousemove', bumpUi);
      window.removeEventListener('pointerdown', bumpUi);
      window.removeEventListener('touchstart', bumpUi);
      window.removeEventListener('keydown', bumpUi);
      clearTimeout(timeoutId);
    };
  }, [entered, controlsOpen]);

  // Global keyboard shortcuts (W3C XAUR accessibility)
  const handleGlobalKeys = useCallback((e) => {
    if (!entered) return;
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const key = e.key.toLowerCase();
    if (key === 'c') {
      setControlsOpen(prev => !prev);
    } else if (key === 'o') {
      setOpticalAr(prev => !prev);
    } else if (key === 'r') {
      setCalmMotion(prev => !prev);
    } else if (key === 'f') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [entered]);

  useEffect(() => {
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, [handleGlobalKeys]);

  const handleEnter = (mode) => {
    setLaunchMode(mode);
    setEntered(true);
    setUiVisible(true);
  };

  return React.createElement("div", { className: "relative w-screen h-screen overflow-hidden bg-black text-white select-none" },
    React.createElement("div", { className: "absolute inset-0 z-0" },
      React.createElement(Visualizer, {
        settings: settings,
        uiVisible: uiVisible || controlsOpen,
        entered: entered,
        launchMode: launchMode,
        opticalAr: opticalAr,
        setOpticalAr: setOpticalAr,
        calmMotion: calmMotion,
        setCalmMotion: setCalmMotion
      })
    ),

    entered && React.createElement(Controls, {
      settings: settings,
      setSettings: setSettings,
      uiVisible: uiVisible || controlsOpen,
      isOpen: controlsOpen,
      setIsOpen: setControlsOpen,
      onReset: () => setSettings(DEFAULT_SETTINGS)
    }),

    // Privacy-First Gesture-Gated Entry Portal (Design Guidelines §6)
    !entered && React.createElement("main", {
      className: "fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#05070d]/90 backdrop-blur-xl",
      "aria-label": "Audio Visualizer Entry Portal"
    },
      React.createElement("div", { className: "spatial-glass rounded-3xl max-w-lg w-full p-7 text-center" },
        React.createElement("h1", { className: "text-4xl sm:text-5xl font-bold tracking-tight text-white mb-3 leading-none" },
          "AUDIO ",
          React.createElement("span", { className: "text-cyan-400" }, "VISUALIZER")
        ),
        React.createElement("p", { className: "text-slate-300 text-sm leading-relaxed mb-6" },
          "Kinetic spatial audio-reactive grid & vector engine. Microphone audio runs ",
          React.createElement("strong", { className: "text-white" }, "100% locally in your browser"),
          "—zero recording, zero uploads, zero tracking."
        ),
        React.createElement("div", { className: "flex flex-col gap-3" },
          React.createElement("button", {
            type: "button",
            onClick: () => handleEnter('mic'),
            className: "pill-btn w-full py-3 text-sm font-bold tracking-wider uppercase !bg-cyan-500/25 !border-cyan-400/75 hover:!bg-cyan-400/35 text-cyan-50"
          }, "Enable Live Microphone"),
          React.createElement("button", {
            type: "button",
            onClick: () => handleEnter('demo'),
            className: "pill-btn w-full py-2.5 text-xs text-slate-200"
          }, "Launch Touch & Pulse Mode (No Mic)")
        ),
        React.createElement("p", {
          className: "text-right text-[10px] text-slate-400/90 mt-3",
          style: { fontFamily: "'Courier New', Courier, monospace" }
        }, "an Urbanmasque experience")
      )
    ),

    // Subtle bottom-left attribution on desktop (fades with HUD)
    entered && React.createElement("div", {
      className: `fixed bottom-5 left-5 z-10 hidden md:block transition-opacity duration-700 ${uiVisible || controlsOpen ? 'opacity-70' : 'opacity-0 pointer-events-none'}`
    },
      React.createElement("p", { className: "text-[11px] font-mono-tech text-cyan-300/75 pointer-events-none" }, "TAP OR DRAG CANVAS FOR RIPPLES"),
      React.createElement("a", {
        href: "https://www.instagram.com/urbanmasque.tv",
        target: "_blank",
        rel: "noopener noreferrer",
        className: "text-[11px] font-mono-tech text-slate-400 mt-0.5 block hover:text-cyan-200 transition-colors"
      }, "INSTAGRAM.COM/URBANMASQUE.TV")
    )
  );
};

export default App;
