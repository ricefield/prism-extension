// The Prism mark: a beam enters, a spectrum leaves. Shared by the button (inside its shadow root) and the menu.
globalThis.PrismLogo = {
  svg: '<svg class="prism-logo" viewBox="0 0 42 32" aria-hidden="true" focusable="false">'
    + '<line class="beam" x1="1" y1="18" x2="10" y2="18"/>'
    + ['#8b5cf6', '#3b82f6', '#22c55e', '#eab308', '#ef4444'].map((c, i) => `<line stroke="${c}" x1="20.5" y1="15" x2="40" y2="${5 + i * 5.5}"/>`).join('')
    + '<path class="tri" d="M16 5.5 26.5 26.5h-21z"/></svg>',
  css: '.prism-logo{width:1.65em;height:1.25em;flex:none;overflow:visible}'
    + '.prism-logo line,.prism-logo path{stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round;fill:none}'
    + '.prism-logo .beam{stroke:currentColor;opacity:.75}.prism-logo .tri{stroke:currentColor}',
};
