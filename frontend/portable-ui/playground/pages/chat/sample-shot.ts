// A made-up app screen (1280×800) to mark up in the image editor's demos: a run board with a sidebar, a header and cards.
const card = (x: number, y: number, title: string, tone: string) => `
  <rect x="${x}" y="${y}" width="300" height="150" rx="12" fill="#ffffff" stroke="#e4e4e7"/>
  <rect x="${x + 20}" y="${y + 22}" width="12" height="12" rx="6" fill="${tone}"/>
  <text x="${x + 42}" y="${y + 33}" font-family="sans-serif" font-size="16" font-weight="600" fill="#18181b">${title}</text>
  <rect x="${x + 20}" y="${y + 60}" width="200" height="10" rx="5" fill="#d4d4d8"/>
  <rect x="${x + 20}" y="${y + 82}" width="150" height="10" rx="5" fill="#e4e4e7"/>
  <rect x="${x + 20}" y="${y + 112}" width="70" height="22" rx="11" fill="${tone}" opacity="0.15"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
  <rect width="1280" height="800" fill="#f4f4f5"/>
  <rect width="240" height="800" fill="#18181b"/>
  <text x="28" y="48" font-family="sans-serif" font-size="20" font-weight="700" fill="#fafafa">Runs</text>
  ${[0, 1, 2, 3, 4].map((i) => `<rect x="28" y="${96 + i * 44}" width="${150 - i * 14}" height="12" rx="6" fill="#52525b"/>`).join('')}
  <rect x="240" width="1040" height="72" fill="#ffffff" stroke="#e4e4e7"/>
  <text x="280" y="45" font-family="sans-serif" font-size="22" font-weight="600" fill="#18181b">Run board</text>
  <rect x="1080" y="20" width="160" height="34" rx="8" fill="#2563eb"/>
  <text x="1112" y="42" font-family="sans-serif" font-size="15" font-weight="600" fill="#ffffff">New run</text>
  ${card(280, 112, 'nightly-backup', '#16a34a')}${card(610, 112, 'site-audit', '#dc2626')}${card(940, 112, 'deploy-preview', '#16a34a')}
  ${card(280, 292, 'archive-runs', '#d97706')}${card(610, 292, 'sync-docs', '#16a34a')}${card(940, 292, 'e2e', '#dc2626')}
  <rect x="280" y="472" width="960" height="280" rx="12" fill="#ffffff" stroke="#e4e4e7"/>
  <text x="304" y="510" font-family="sans-serif" font-size="16" font-weight="600" fill="#18181b">Last 30 days</text>
  <polyline points="304,700 400,660 500,690 600,610 700,640 800,560 900,600 1000,540 1100,570 1210,520" fill="none" stroke="#2563eb" stroke-width="4"/>
</svg>`;
export const SAMPLE_SHOT = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/** A phone's screen (540×1200), an app's pay sheet: The build farm's live view in the playground (app/build-farm-data.ts). */
const phone = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="1200" viewBox="0 0 540 1200">
<rect width="540" height="1200" fill="#f6f7f9"/><rect width="540" height="64" fill="#1f2937"/>
<text x="24" y="42" font-family="sans-serif" font-size="24" fill="#fff">10:42</text>
<rect y="64" width="540" height="120" fill="#4f46e5"/><text x="32" y="140" font-family="sans-serif" font-size="40" font-weight="600" fill="#fff">Pay</text>
<g font-family="sans-serif" font-size="28" fill="#111827">
<rect x="24" y="220" width="492" height="96" rx="16" fill="#fff"/><text x="48" y="278">Coffee beans</text><text x="420" y="278">€14</text>
<rect x="24" y="332" width="492" height="96" rx="16" fill="#fff"/><text x="48" y="390">Filter papers</text><text x="432" y="390">€4</text>
<rect x="24" y="444" width="492" height="96" rx="16" fill="#fff"/><text x="48" y="502">Grinder</text><text x="420" y="502">€89</text>
<rect x="24" y="580" width="492" height="200" rx="16" fill="#fff"/><text x="48" y="632" fill="#6b7280">Card number</text>
<rect x="48" y="656" width="444" height="80" rx="10" fill="#f3f4f6"/><text x="68" y="708">4242 4242 4242 4242</text></g>
<rect x="24" y="1060" width="492" height="96" rx="48" fill="#4f46e5"/><text x="270" y="1120" text-anchor="middle" font-family="sans-serif" font-size="32" font-weight="600" fill="#fff">Pay €107</text>
</svg>`;
export const SAMPLE_PHONE_SHOT = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(phone)}`;

/** A small chat screenshot (180×120): a run's result in the chat's sample runs (run-transcripts.tsx). */
export const SAMPLE_CHAT_SHOT = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="120" viewBox="0 0 180 120"><rect width="180" height="120" fill="#f4f4f5"/><rect x="14" y="18" width="152" height="40" rx="10" fill="#2563eb"/><text x="24" y="43" font-family="sans-serif" font-size="13" fill="#fff">The preview is live at htt</text><rect x="14" y="70" width="110" height="32" rx="10" fill="#e4e4e7"/><text x="24" y="91" font-family="sans-serif" font-size="13" fill="#18181b">Thanks!</text></svg>`)}`;
