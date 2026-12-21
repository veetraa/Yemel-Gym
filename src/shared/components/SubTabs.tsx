/** Navegación interna de una sección: texto con subrayado de acento, scroll horizontal. */
export function SubTabs({ id, items, value, onChange }: { id: string; items: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <div role="tablist" aria-label={id} className="flex gap-6 overflow-x-auto scroll px-5 border-b border-line">
      {items.map((it) => {
        const on = it.key === value
        return (
          <button key={it.key} role="tab" aria-selected={on} onClick={() => onChange(it.key)}
            ref={(el) => { if (on && el) el.scrollIntoView({ inline: 'center', block: 'nearest' }) }}
            className={`relative shrink-0 h-12 text-[15px] font-semibold transition-colors ${on ? 'text-white' : 'text-dim'}`}>
            {it.label}
            {on && <span className="absolute left-0 right-0 -bottom-px h-[2.5px] rounded-full bg-glow" />}
          </button>
        )
      })}
    </div>
  )
}
