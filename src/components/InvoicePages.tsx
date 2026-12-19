import type { LaidOutDoc, Prim, RGB } from '../lib/invoiceLayout'

const rgb = (c: RGB) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`

function PrimView({ p }: { p: Prim }) {
  if (p.t === 'rect') {
    return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={p.radius} fill={rgb(p.fill)} />
  }
  if (p.t === 'line') {
    return (
      <line x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke={rgb(p.color)} strokeWidth={p.width} />
    )
  }
  return (
    <text
      x={p.x}
      y={p.y}
      fontSize={p.size}
      fontWeight={p.bold ? 700 : 400}
      textAnchor={p.align === 'right' ? 'end' : 'start'}
      fill={rgb(p.color)}
      xmlSpace="preserve"
    >
      {p.text}
    </text>
  )
}

/**
 * Draws the laid-out invoice on screen. It reads the same positioned text and
 * shapes that the PDF writer uses, so what she previews is what gets exported.
 * Pages stay white (like paper) in dark mode.
 */
export function InvoicePages({ doc }: { doc: LaidOutDoc }) {
  return (
    <div className="space-y-4">
      {doc.pages.map((prims, i) => (
        <svg
          key={i}
          viewBox={`0 0 ${doc.width} ${doc.height}`}
          role="img"
          aria-label={`Invoice preview, page ${i + 1} of ${doc.pages.length}`}
          className="block h-auto w-full rounded-xl border border-line bg-white shadow-card"
          fontFamily="Helvetica, Arial, sans-serif"
        >
          {prims.map((p, j) => (
            <PrimView key={j} p={p} />
          ))}
        </svg>
      ))}
    </div>
  )
}
