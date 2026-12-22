import React, { useState } from 'react';
import {
  SlidersHorizontal, X, Palette, Type, Info, Activity,
  ChevronDown, ChevronUp, LayoutGrid, Highlighter, Layers,
  FileText, RotateCcw
} from 'lucide-react';
import { ControlInput } from './ControlInput.js';
import { POPULAR_FONTS } from '../constants.js';

const ControlSection = ({
  title,
  icon,
  isOpen,
  onToggle,
  children,
  headerColorClass = "text-slate-200"
}) => {
  return React.createElement("div", { className: "border border-slate-700/60 bg-slate-900/50 rounded-2xl overflow-hidden transition-all duration-200" },
    React.createElement("button", {
      type: "button",
      onClick: onToggle,
      "aria-expanded": isOpen,
      className: "w-full flex items-center justify-between px-3.5 py-3 bg-slate-900/60 hover:bg-slate-800/70 transition-colors text-left"
    },
      React.createElement("div", { className: `flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${headerColorClass}` },
        icon,
        React.createElement("span", null, title)
      ),
      isOpen
        ? React.createElement(ChevronUp, { size: 16, className: "text-slate-400" })
        : React.createElement(ChevronDown, { size: 16, className: "text-slate-400" })
    ),
    React.createElement("div", {
      className: `transition-all duration-200 ease-in-out ${isOpen ? 'max-h-[1200px] opacity-100 p-3.5' : 'max-h-0 opacity-0 p-0 overflow-hidden'}`
    },
      children
    )
  );
};

export const Controls = ({ settings, setSettings, uiVisible, isOpen, setIsOpen, onReset }) => {
  const [openSections, setOpenSections] = useState({
    layout: true,
    reaction: false,
    color: false,
    textContent: false,
    textStyle: false,
    textHighlight: false,
    shadowMirror: false,
    directions: false
  });

  const toggleSection = (key) => {
    setOpenSections(prev => {
      if (prev[key]) return { ...prev, [key]: false };
      return Object.keys(prev).reduce((acc, k) => {
        acc[k] = k === key;
        return acc;
      }, {});
    });
  };

  const updateSetting = (key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const updateSettingEvent = (key) => (e) => updateSetting(key, e.target.value);
  const updateSettingCheckbox = (key) => (e) => updateSetting(key, e.target.checked);

  if (!isOpen) {
    return React.createElement("button", {
      type: "button",
      onClick: () => setIsOpen(true),
      className: `pill-btn spatial-glass fixed bottom-5 right-5 z-50 !px-4 !py-2.5 transition-all duration-500 ${uiVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'}`,
      "aria-label": "Open Visualizer Controls",
      title: "Open Controls (C)"
    },
      React.createElement(SlidersHorizontal, { size: 16, className: "text-cyan-300" }),
      React.createElement("span", { className: "text-xs font-bold tracking-wider uppercase" }, "Controls")
    );
  }

  // Responsive: Bottom sheet on mobile (keeps top visualizer visible!) | Frosted side panel on desktop
  return React.createElement("aside", {
    className: "spatial-glass fixed z-50 overflow-y-auto bottom-0 left-0 right-0 max-h-[60vh] rounded-t-3xl sm:top-0 sm:bottom-0 sm:left-auto sm:right-0 sm:w-80 sm:max-h-none sm:rounded-none sm:rounded-l-2xl transition-all duration-300",
    "aria-label": "Visualizer Settings"
  },
    React.createElement("div", { className: "flex justify-between items-center px-5 py-4 border-b border-slate-700/60 bg-slate-950/75 sticky top-0 z-10 backdrop-blur-lg" },
      React.createElement("div", { className: "flex items-center gap-2" },
        React.createElement(SlidersHorizontal, { size: 16, className: "text-cyan-300" }),
        React.createElement("h2", { className: "text-sm font-bold text-white tracking-widest uppercase" }, "Controls")
      ),
      React.createElement("div", { className: "flex items-center gap-2" },
        React.createElement("button", {
          type: "button",
          onClick: onReset,
          className: "pill-btn !min-h-[30px] !px-2.5 !py-1 !text-[11px] text-slate-300",
          title: "Reset all settings to defaults"
        },
          React.createElement(RotateCcw, { size: 13 }),
          React.createElement("span", null, "Reset")
        ),
        React.createElement("button", {
          type: "button",
          onClick: () => setIsOpen(false),
          className: "pill-btn !min-h-[30px] !px-2 !py-1 text-slate-300",
          "aria-label": "Close Controls"
        },
          React.createElement(X, { size: 16 })
        )
      )
    ),
    React.createElement("div", { className: "p-3.5 space-y-2.5 pb-10" },
      React.createElement(ControlSection, {
        title: "Layout & Reaction",
        icon: React.createElement(LayoutGrid, { size: 15, className: "text-cyan-300" }),
        isOpen: openSections.layout,
        onToggle: () => toggleSection('layout')
      },
        React.createElement("label", { className: "block text-[11px] uppercase tracking-wider text-slate-400 mb-1.5 font-semibold" }, "Geometry Layout"),
        React.createElement("select", {
          value: settings.layoutMode,
          onChange: updateSettingEvent('layoutMode'),
          className: "w-full p-2.5 bg-slate-950/80 text-white rounded-xl border border-slate-700 text-sm mb-3"
        },
          React.createElement("option", { value: "Grid" }, "Grid"),
          React.createElement("option", { value: "Vector" }, "Radial Vector")
        ),
        React.createElement("label", { className: "block text-[11px] uppercase tracking-wider text-slate-400 mb-1.5 font-semibold" }, "Audio Reaction Mode"),
        React.createElement("select", {
          value: settings.audioReactionMode,
          onChange: updateSettingEvent('audioReactionMode'),
          className: "w-full p-2.5 bg-slate-950/80 text-white rounded-xl border border-slate-700 text-sm mb-3"
        },
          React.createElement("option", { value: "Ripple" }, "Ripple"),
          React.createElement("option", { value: "Wave" }, "Wave"),
          React.createElement("option", { value: "Immerse" }, "Immerse")
        ),
        React.createElement(ControlInput, {
          label: "Audio Gain",
          value: settings.audioGain,
          min: 0.1,
          max: 10,
          step: 0.1,
          onChange: (v) => updateSetting('audioGain', v),
          format: (v) => `${v.toFixed(1)}x`
        })
      ),

      React.createElement(ControlSection, {
        title: "Color Palette",
        icon: React.createElement(Palette, { size: 15, className: "text-cyan-300" }),
        isOpen: openSections.color,
        onToggle: () => toggleSection('color')
      },
        React.createElement(ControlInput, {
          label: "Object Hue",
          value: settings.baseHue,
          min: 0,
          max: 360,
          step: 1,
          onChange: (v) => updateSetting('baseHue', v),
          gradient: "linear-gradient(90deg, hsl(0,100%,50%), hsl(60,100%,50%), hsl(120,100%,50%), hsl(180,100%,50%), hsl(240,100%,50%), hsl(300,100%,50%), hsl(360,100%,50%))"
        }),
        React.createElement(ControlInput, {
          label: "Object Saturation",
          value: settings.objectSaturation,
          min: 0,
          max: 100,
          step: 1,
          onChange: (v) => updateSetting('objectSaturation', v),
          format: (v) => `${v}%`,
          gradient: `linear-gradient(90deg, hsl(${settings.baseHue}, 0%, 50%), hsl(${settings.baseHue}, 100%, 50%))`
        }),
        React.createElement(ControlInput, {
          label: "Background Hue",
          value: settings.backgroundColor,
          min: 0,
          max: 360,
          step: 1,
          onChange: (v) => updateSetting('backgroundColor', v),
          gradient: "linear-gradient(90deg, hsl(0,50%,22%), hsl(60,50%,22%), hsl(120,50%,22%), hsl(180,50%,22%), hsl(240,50%,22%), hsl(300,50%,22%), hsl(360,50%,22%))"
        }),
        React.createElement(ControlInput, {
          label: "Background Brightness",
          value: settings.backgroundBrightness,
          min: 0,
          max: 100,
          step: 1,
          onChange: (v) => updateSetting('backgroundBrightness', v),
          format: (v) => `${v}%`,
          gradient: `linear-gradient(90deg, hsl(${settings.backgroundColor}, 50%, 0%), hsl(${settings.backgroundColor}, 50%, 100%))`
        })
      ),

      React.createElement(ControlSection, {
        title: "Text Overlay",
        icon: React.createElement(FileText, { size: 15, className: "text-cyan-300" }),
        isOpen: openSections.textContent,
        onToggle: () => toggleSection('textContent')
      },
        React.createElement("input", {
          type: "text",
          placeholder: "Main Text",
          value: settings.textOverlay,
          onChange: updateSettingEvent('textOverlay'),
          className: "w-full p-2.5 bg-slate-950/80 text-white rounded-xl border border-slate-700 text-sm mb-2.5"
        }),
        React.createElement("input", {
          type: "text",
          placeholder: "Sub Text",
          value: settings.subTextOverlay,
          onChange: updateSettingEvent('subTextOverlay'),
          className: "w-full p-2.5 bg-slate-950/80 text-white rounded-xl border border-slate-700 text-sm"
        })
      ),

      React.createElement(ControlSection, {
        title: "Typography & Color",
        icon: React.createElement(Type, { size: 15, className: "text-cyan-300" }),
        isOpen: openSections.textStyle,
        onToggle: () => toggleSection('textStyle')
      },
        React.createElement("select", {
          value: settings.fontFamily,
          onChange: updateSettingEvent('fontFamily'),
          className: "w-full p-2.5 bg-slate-950/80 text-white rounded-xl border border-slate-700 text-sm mb-3.5"
        },
          POPULAR_FONTS.map(font => React.createElement("option", { key: font, value: font }, font))
        ),
        React.createElement("label", { className: "flex items-center gap-2 text-sm text-slate-200 mb-3 cursor-pointer" },
          React.createElement("input", { type: "checkbox", checked: settings.customTextOverlayColor, onChange: updateSettingCheckbox('customTextOverlayColor'), className: "accent-cyan-400" }),
          React.createElement("span", null, "Custom Text Color")
        ),
        settings.customTextOverlayColor && React.createElement("div", null,
          React.createElement(ControlInput, { label: "Text Hue", value: settings.textOverlayHue, min: 0, max: 360, step: 1, onChange: v => updateSetting('textOverlayHue', v) }),
          React.createElement(ControlInput, { label: "Text Saturation", value: settings.textOverlaySaturation, min: 0, max: 100, step: 1, onChange: v => updateSetting('textOverlaySaturation', v) }),
          React.createElement(ControlInput, { label: "Text Brightness", value: settings.textOverlayBrightness, min: 0, max: 100, step: 1, onChange: v => updateSetting('textOverlayBrightness', v) })
        )
      ),

      React.createElement(ControlSection, {
        title: "Text Highlight Band",
        icon: React.createElement(Highlighter, { size: 15, className: "text-cyan-300" }),
        isOpen: openSections.textHighlight,
        onToggle: () => toggleSection('textHighlight')
      },
        React.createElement("label", { className: "flex items-center gap-2 text-sm text-slate-200 mb-3 cursor-pointer" },
          React.createElement("input", { type: "checkbox", checked: settings.textHighlight, onChange: updateSettingCheckbox('textHighlight'), className: "accent-cyan-400" }),
          React.createElement("span", null, "Enable Highlight Band")
        ),
        settings.textHighlight && React.createElement("div", null,
          React.createElement("select", {
            value: settings.textHighlightMode,
            onChange: updateSettingEvent('textHighlightMode'),
            className: "w-full p-2.5 bg-slate-950/80 text-white rounded-xl border border-slate-700 text-sm mb-3.5"
          },
            React.createElement("option", { value: "Default" }, "Default (Black)"),
            React.createElement("option", { value: "Custom" }, "Custom Color")
          ),
          settings.textHighlightMode === 'Custom' && React.createElement("div", null,
            React.createElement(ControlInput, { label: "Highlight Hue", value: settings.textHighlightHue, min: 0, max: 360, step: 1, onChange: v => updateSetting('textHighlightHue', v) }),
            React.createElement(ControlInput, { label: "Highlight Saturation", value: settings.textHighlightSaturation, min: 0, max: 100, step: 1, onChange: v => updateSetting('textHighlightSaturation', v) }),
            React.createElement(ControlInput, { label: "Highlight Brightness", value: settings.textHighlightBrightness, min: 0, max: 100, step: 1, onChange: v => updateSetting('textHighlightBrightness', v) }),
            React.createElement(ControlInput, { label: "Highlight Opacity", value: settings.textHighlightOpacity, min: 0, max: 100, step: 1, onChange: v => updateSetting('textHighlightOpacity', v) })
          ),
          React.createElement(ControlInput, { label: "Padding", value: settings.textHighlightPadding, min: 0, max: 100, step: 1, onChange: v => updateSetting('textHighlightPadding', v) }),
          React.createElement(ControlInput, { label: "Y-Offset", value: settings.textHighlightYOffset, min: -100, max: 100, step: 1, onChange: v => updateSetting('textHighlightYOffset', v) }),
          React.createElement("label", { className: "flex items-center gap-2 text-sm text-slate-200 my-3 cursor-pointer" },
            React.createElement("input", { type: "checkbox", checked: settings.textHighlightBorder, onChange: updateSettingCheckbox('textHighlightBorder'), className: "accent-cyan-400" }),
            React.createElement("span", null, "Enable Border")
          ),
          settings.textHighlightBorder && React.createElement("div", null,
            React.createElement(ControlInput, { label: "Border Hue", value: settings.textHighlightBorderHue, min: 0, max: 360, step: 1, onChange: v => updateSetting('textHighlightBorderHue', v) }),
            React.createElement(ControlInput, { label: "Border Saturation", value: settings.textHighlightBorderSaturation, min: 0, max: 100, step: 1, onChange: v => updateSetting('textHighlightBorderSaturation', v) }),
            React.createElement(ControlInput, { label: "Border Brightness", value: settings.textHighlightBorderBrightness, min: 0, max: 100, step: 1, onChange: v => updateSetting('textHighlightBorderBrightness', v) })
          )
        )
      ),

      React.createElement(ControlSection, {
        title: "Shadow / Mirror",
        icon: React.createElement(Layers, { size: 15, className: "text-cyan-300" }),
        isOpen: openSections.shadowMirror,
        onToggle: () => toggleSection('shadowMirror')
      },
        React.createElement("label", { className: "flex items-center gap-2 text-sm text-slate-200 mb-3 cursor-pointer" },
          React.createElement("input", { type: "checkbox", checked: settings.mirrorShadow, onChange: updateSettingCheckbox('mirrorShadow'), className: "accent-cyan-400" }),
          React.createElement("span", null, "Enable Mirror Shadow")
        ),
        settings.mirrorShadow && React.createElement("div", null,
          React.createElement(ControlInput, { label: "Angle", value: settings.mirrorAngle, min: 0, max: 360, step: 1, onChange: v => updateSetting('mirrorAngle', v) }),
          React.createElement(ControlInput, { label: "Distance", value: settings.mirrorDistance, min: 0, max: 50, step: 1, onChange: v => updateSetting('mirrorDistance', v) }),
          React.createElement(ControlInput, { label: "Hue", value: settings.mirrorHue, min: 0, max: 360, step: 1, onChange: v => updateSetting('mirrorHue', v) }),
          React.createElement(ControlInput, { label: "Saturation", value: settings.mirrorSaturation, min: 0, max: 100, step: 1, onChange: v => updateSetting('mirrorSaturation', v) }),
          React.createElement(ControlInput, { label: "Brightness", value: settings.mirrorBrightness, min: 0, max: 100, step: 1, onChange: v => updateSetting('mirrorBrightness', v) }),
          React.createElement(ControlInput, { label: "Opacity", value: settings.mirrorOpacity, min: 0, max: 100, step: 1, onChange: v => updateSetting('mirrorOpacity', v) }),
          React.createElement("label", { className: "flex items-center gap-2 text-sm text-slate-200 my-2 cursor-pointer" },
            React.createElement("input", { type: "checkbox", checked: settings.mirrorFixedOpacity, onChange: updateSettingCheckbox('mirrorFixedOpacity'), className: "accent-cyan-400" }),
            React.createElement("span", null, "Fixed Opacity")
          )
        )
      ),

      React.createElement(ControlSection, {
        title: "Shortcuts & Tips",
        icon: React.createElement(Info, { size: 15, className: "text-cyan-300" }),
        isOpen: openSections.directions,
        onToggle: () => toggleSection('directions'),
        headerColorClass: "text-cyan-300"
      },
        React.createElement("p", { className: "text-slate-300 text-xs leading-relaxed" },
          "Tap or drag anywhere on the canvas to launch physics ripples. Keyboard: Space = Pulse, M = Mic, C = Controls, O = Aura AR, R = Calm motion, Y = Auto-Cycle, F = Fullscreen. HUD hides after 5s of idle when controls are closed."
        )
      )
    )
  );
};
