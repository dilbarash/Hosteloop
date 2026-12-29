const COLOURS = ["#FCD34D", "#8FB4E3", "#1D4E89", "#34D399", "#FFFFFF"];

export function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 60 }, (_, i) => (
        <span
          key={i}
          className="hl-confetti absolute top-0 h-3 w-2 rounded-[2px]"
          style={
            {
              left: `${(i * 37) % 100}%`,
              background: COLOURS[i % COLOURS.length],
              "--x": `${((i * 53) % 160) - 80}px`,
              "--r": `${360 + ((i * 97) % 540)}deg`,
              "--t": `${1.8 + ((i * 13) % 12) / 10}s`,
              "--d": `${((i * 29) % 50) / 100}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
