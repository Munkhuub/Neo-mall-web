// Self-hosted placeholder images for mock/test data: /placeholder?text=…&size=800x800&bg=f3f4f6&fg=030708
// (external placeholder services throttle a page that loads many images at once).
const hex = (v: string | null, fallback: string) => (v && /^[0-9a-f]{6}$/i.test(v) ? `#${v}` : fallback);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Greedy word wrap to at most `max` characters per line. */
function wrap(text: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && (line + " " + word).length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.slice(0, 5);
}

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const [w, h] = (q.get("size") ?? "800x800").split("x").map((n) => Math.min(Math.max(Number(n) || 800, 50), 2400));
  const bg = hex(q.get("bg"), "#f3f4f6");
  const fg = hex(q.get("fg"), "#030708");
  const text = (q.get("text") ?? "Neo mall").slice(0, 120);
  const fontSize = Math.round(Math.min(w, h) * (w > h * 1.5 ? 0.12 : 0.065));
  const lines = wrap(text, w > h * 1.5 ? 28 : 18);
  const lineH = fontSize * 1.25;
  const y0 = h / 2 - ((lines.length - 1) * lineH) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<rect width="100%" height="100%" fill="${bg}"/>
<text x="50%" text-anchor="middle" dominant-baseline="middle" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="${fontSize}" fill="${fg}">
${lines.map((l, i) => `<tspan x="50%" y="${y0 + i * lineH}">${esc(l)}</tspan>`).join("")}
</text></svg>`;
  return new Response(svg, {
    headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=31536000, immutable" },
  });
}
