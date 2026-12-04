// The Prism mark: a beam enters, a spectrum leaves. Shared by the pill (inside its shadow root) and the panel.
// Give the svg the class "busy" to animate it. Colors come from currentColor except the spectrum.
globalThis.PrismLogo = {
  svg: '<svg class="prism-logo" viewBox="0 0 42 32" aria-hidden="true" focusable="false">'
    + '<line class="beam" x1="1" y1="18" x2="10" y2="18"/>'
    + ['#8b5cf6', '#3b82f6', '#22c55e', '#eab308', '#ef4444'].map((c, i) => `<line class="ray" style="--i:${i}" stroke="${c}" x1="20.5" y1="15" x2="40" y2="${5 + i * 5.5}"/>`).join('')
    + '<path class="tri" d="M16 5.5 26.5 26.5h-21z"/></svg>',
  css: '.prism-logo{width:1.65em;height:1.25em;flex:none;overflow:visible}'
    + '.prism-logo line,.prism-logo path{stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;fill:none}'
    + '.prism-logo .beam{stroke:currentColor;opacity:.75}.prism-logo .tri{stroke:currentColor}'
    + '.prism-logo.busy .beam{animation:prism-beam 1.6s ease-in-out infinite}'
    + '.prism-logo.busy .ray{stroke-dasharray:24;animation:prism-ray 1.6s ease-in-out infinite;animation-delay:calc(var(--i) * .08s)}'
    + '.prism-logo.once .ray{stroke-dasharray:24;animation:prism-ray-in .7s ease-out both;animation-delay:calc(var(--i) * .07s)}'
    + '@keyframes prism-beam{0%,100%{opacity:.25}40%{opacity:.9}}'
    + '@keyframes prism-ray{0%,20%{stroke-dashoffset:24}55%,75%{stroke-dashoffset:0}100%{stroke-dashoffset:-24}}'
    + '@keyframes prism-ray-in{from{stroke-dashoffset:24}to{stroke-dashoffset:0}}'
    + '@media(prefers-reduced-motion:reduce){.prism-logo .beam,.prism-logo .ray{animation:none!important;stroke-dasharray:none}}',
};
