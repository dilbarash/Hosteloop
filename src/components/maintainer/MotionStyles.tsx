/**
 * Keyframes used only by the Maintainer portal. React hoists and dedupes this
 * tag, so the shared globals.css doesn't need to change.
 */
const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .maintenance .hl-rise { animation: maintainer-rise .25s cubic-bezier(.2,.8,.2,1) backwards; animation-delay: calc(var(--i, 0) * 30ms); }
  .maintenance .hl-pop { animation: maintainer-pop .3s cubic-bezier(.2,.9,.3,1.5) backwards; }
}
.maintenance[data-calm="true"] *, .maintenance[data-calm="true"] *::before { animation: none !important; transition: none !important; }
.maintenance :is(a, button, input, select, textarea, summary) { scroll-margin-block: 6rem 9rem; }
@media (max-width: 767px) {
  .maintenance:has(textarea:focus) .hl-thumb { display: none; }
}
@keyframes maintainer-rise { from { opacity: 0; transform: translateY(8px); } }
@keyframes maintainer-pop { from { opacity: 0; transform: scale(.6); } }
`;

export function MotionStyles() {
  return (
    <style href="maintainer-motion" precedence="medium">
      {CSS}
    </style>
  );
}

/** Sets the stagger position read by the hl-* classes. */
export function stagger(index: number): React.CSSProperties {
  return { "--i": index } as React.CSSProperties;
}
