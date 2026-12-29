/**
 * Keyframes used only by the Hosteller portal. React hoists and dedupes this
 * tag, so the shared globals.css doesn't need to change.
 */
const CSS = `
@media (prefers-reduced-motion: no-preference) {
  .hl-rise { animation: hl-rise .4s cubic-bezier(.2,.8,.2,1) backwards; animation-delay: calc(var(--i, 0) * 45ms); }
  .hl-light { animation: hl-light .7s ease-out backwards; animation-delay: calc(350ms + min(var(--i, 0), 8) * 130ms); }
  .hl-tower { transform-origin: bottom; animation: hl-tower .6s cubic-bezier(.2,.9,.3,1) backwards; animation-delay: calc(var(--i, 0) * 80ms); }
  .hl-star { animation: hl-star 3.5s ease-in-out 5; animation-delay: calc(var(--i, 0) * -700ms); }
  .hl-fill { transform-origin: left; animation: hl-fill .45s ease-out backwards; animation-delay: calc(200ms + var(--i, 0) * 110ms); }
  .hl-now { position: relative; overflow: hidden; }
  .hl-now::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255,255,255,.75), transparent); animation: hl-sweep 2.2s ease-in-out .9s 3 both; }
  .hl-toast { animation: hl-toast .4s cubic-bezier(.2,.9,.3,1.2) backwards; }
  .hl-pop { animation: hl-pop .45s cubic-bezier(.2,.9,.3,1.5) backwards; }
  .hl-confetti { animation: hl-confetti var(--t) cubic-bezier(.2,.6,.5,1) forwards; animation-delay: var(--d); }
}
@media (prefers-reduced-motion: reduce) { .hl-confetti { display: none; } }
@keyframes hl-rise { from { opacity: 0; transform: translateY(14px); } }
@keyframes hl-light { 0% { opacity: .1; } 35% { opacity: 1; } 50% { opacity: .3; } 100% { opacity: 1; } }
@keyframes hl-tower { from { transform: scaleY(0); } }
@keyframes hl-star { 50% { opacity: .2; } }
@keyframes hl-fill { from { transform: scaleX(0); } }
@keyframes hl-sweep { from { transform: translateX(-100%); } 60%, to { transform: translateX(100%); } }
@keyframes hl-toast { from { opacity: 0; transform: translateY(24px) scale(.96); } }
@keyframes hl-pop { from { opacity: 0; transform: scale(.6); } }
@keyframes hl-confetti {
  from { opacity: 1; transform: translate(0, -10vh) rotate(0); }
  80% { opacity: 1; }
  to { opacity: 0; transform: translate(var(--x), 100vh) rotate(var(--r)); }
}
`;

export function MotionStyles() {
  return (
    <style href="hosteller-motion" precedence="medium">
      {CSS}
    </style>
  );
}

/** Sets the stagger position read by the hl-* classes. */
export function stagger(index: number): React.CSSProperties {
  return { "--i": index } as React.CSSProperties;
}
