import React from 'react';

export const ControlInput = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  gradient
}) => {
  const inputId = `ctrl-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return React.createElement("div", { className: "flex flex-col mb-3.5" },
    React.createElement("div", { className: "flex justify-between items-center mb-1.5" },
      React.createElement("label", {
        htmlFor: inputId,
        className: "text-slate-300 text-xs uppercase tracking-wider font-semibold"
      }, label),
      React.createElement("span", { className: "text-cyan-300 font-mono-tech text-xs font-semibold" },
        format ? format(value) : value
      )
    ),
    React.createElement("div", { className: "relative h-6 flex items-center" },
      React.createElement("input", {
        id: inputId,
        type: "range",
        min: min,
        max: max,
        step: step,
        value: value,
        onChange: (e) => onChange(Number(e.target.value)),
        className: "viz-range",
        style: {
          background: gradient || 'rgba(51, 65, 85, 0.85)'
        }
      })
    )
  );
};
