'use client'

import { Boat } from '@/lib/inventory'

interface Props {
  boat: Boat
}

export default function BoatCard({ boat }: Props) {
  const formattedPrice = boat.price > 0
    ? `$${boat.price.toLocaleString()}`
    : 'Call for Price'

  return (
    <div className="rounded-xl border border-white/10 overflow-hidden bg-gradient-to-br from-navy-800/80 to-navy-900/60 hover:border-ocean-400/30 transition-all duration-200 group">
      {/* Image or placeholder */}
      {boat.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={boat.imageUrl}
          alt={`${boat.year} ${boat.make} ${boat.model}`}
          className="w-full h-32 object-cover"
          onError={e => {
            const target = e.target as HTMLImageElement
            target.style.display = 'none'
            target.nextElementSibling?.classList.remove('hidden')
          }}
        />
      ) : null}
      <div className={`${boat.imageUrl ? 'hidden' : ''} w-full h-28 bg-gradient-to-br from-navy-700 to-navy-800 flex items-center justify-center`}>
        <span className="text-4xl opacity-30">🛥️</span>
      </div>

      <div className="p-3">
        {/* Badge row */}
        <div className="flex items-center gap-2 mb-2">
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide ${
            boat.condition === 'new'
              ? 'bg-green-400/15 text-green-400 border border-green-400/20'
              : 'bg-ocean-400/15 text-ocean-400 border border-ocean-400/20'
          }`}>
            {boat.condition}
          </span>
          {boat.category && (
            <span className="text-[10px] text-white/40">{boat.category}</span>
          )}
        </div>

        {/* Name */}
        <h3 className="font-display text-sm font-bold text-white leading-tight mb-1 group-hover:text-ocean-400 transition-colors">
          {boat.year} {boat.make} {boat.model}
        </h3>

        {/* Specs */}
        <div className="flex flex-wrap gap-x-3 gap-y-1 mb-3 text-xs text-white/50">
          {boat.length > 0 && (
            <span className="flex items-center gap-1">
              <span className="text-white/30">📏</span> {boat.length} ft
            </span>
          )}
          {boat.engine && (
            <span className="flex items-center gap-1 truncate max-w-[140px]">
              <span className="text-white/30">⚙️</span>
              <span className="truncate">{boat.engine}</span>
            </span>
          )}
        </div>

        {/* Price + buttons */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold text-coral-400 text-base">
            {formattedPrice}
          </span>
          <div className="flex gap-1.5">
            <a
              href={`https://motomarinedigital.com/inventory/${boat.stock}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white/70 hover:text-white hover:border-white/20 transition-all"
            >
              View Boat
            </a>
            <button
              onClick={() => {
                const msg = document.querySelector('input[type="text"]') as HTMLInputElement
                if (msg) {
                  msg.value = `I'd like to check availability for the ${boat.year} ${boat.make} ${boat.model} (Stock #${boat.stock})`
                  msg.dispatchEvent(new Event('input', { bubbles: true }))
                  msg.focus()
                }
              }}
              className="text-[11px] px-2.5 py-1.5 rounded-lg bg-coral-500/20 border border-coral-400/30 text-coral-400 hover:bg-coral-500/30 hover:border-coral-400/50 transition-all"
            >
              Availability
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
