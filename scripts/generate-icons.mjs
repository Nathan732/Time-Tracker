// Generates the app icons (PNG) from the placeholder "L" design.
// Run with: npm run icons
// Replace the SVG below with the final branding later and run it again.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public')
await mkdir(out, { recursive: true })

const GREEN = '#15803d'

/** The "L" mark, scaled about the centre of a 512 canvas. */
const mark = (scale) => `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <path d="M176 120v256h170" fill="none" stroke="#fff" stroke-width="56"
          stroke-linecap="round" stroke-linejoin="round"/>
  </g>`

const svg = (inner) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${inner}</svg>`)

// "Any" icon: rounded corners, transparent outside them.
const rounded = svg(`<rect width="512" height="512" rx="112" fill="${GREEN}"/>${mark(1)}`)
// Maskable / iOS: full-bleed square (the OS applies its own mask), mark kept in the safe zone.
const fullBleed = svg(`<rect width="512" height="512" fill="${GREEN}"/>${mark(0.8)}`)

const jobs = [
  ['pwa-192x192.png', rounded, 192],
  ['pwa-512x512.png', rounded, 512],
  ['pwa-maskable-512x512.png', fullBleed, 512],
  ['apple-touch-icon.png', fullBleed, 180],
]

for (const [name, source, size] of jobs) {
  await sharp(source).resize(size, size).png().toFile(path.join(out, name))
  console.log('wrote', name)
}
