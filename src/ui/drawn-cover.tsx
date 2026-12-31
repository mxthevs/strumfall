/** One number from 0 to 1 for each pair of digits of the hash, so that a chart always has the same cover. */
const numbersOf = (hash: string) => {
  return (hash.match(/[0-9a-f]{2}/g) ?? []).map((pair) => Number.parseInt(pair, 16) / 255);
};

const WAVES = [0, 1, 2, 3, 4, 5, 6];
const POINTS = Array.from({ length: 26 }, (_, i) => i * 4);

function wavePath(wave: number, steepness: number, shift: number) {
  const top = 46 + wave * 8;
  const line = POINTS.map((x) => {
    const y = top + Math.sin(x * 0.13 * (1 + steepness) + wave + shift * 6) * 3.4;
    return `L${x} ${y.toFixed(1)}`;
  });
  return `M0 ${top}${line.join("")}L100 100L0 100Z`;
}

/** A sun over waves, for songs without an album picture (SPEC-008, F-11). */
export function DrawnCover({ hash }: { hash: string }) {
  const [x = 0.5, y = 0.5, size = 0.5, steepness = 0.5, shift = 0.5, tone = 0] = numbersOf(hash);
  return (
    <svg className={`cover drawn ${tone < 0.5 ? "dark" : "bright"}`} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" />
      <circle cx={25 + x * 50} cy={22 + y * 24} r={14 + size * 13} />
      {WAVES.map((wave) => {
        return <path key={wave} className={wave % 2 ? "odd" : "even"} d={wavePath(wave, steepness, shift)} />;
      })}
    </svg>
  );
}
