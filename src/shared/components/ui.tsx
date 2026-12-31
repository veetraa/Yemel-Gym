import { AnimatePresence, motion } from 'framer-motion'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { haptic } from '../lib/utils'
import { Icon } from './Icon'

export function Button({
  variant = 'primary', size = 'lg', className = '', children, onClick, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg' }) {
  const v = {
    primary: 'bg-accent text-[#0a0e13] font-semibold active:scale-[0.98] active:brightness-90',
    secondary: 'bg-s2 text-white font-semibold ring-1 ring-inset ring-white/10 active:bg-s3 active:scale-[0.98]',
    ghost: 'bg-transparent text-mute font-semibold active:text-white',
    danger: 'bg-danger/15 text-danger font-semibold ring-1 ring-inset ring-danger/25 active:bg-danger/25',
  }[variant]
  const s = { sm: 'h-10 px-4 text-sm rounded-full', md: 'h-12 px-5 text-[15px] rounded-full', lg: 'h-14 px-6 text-[16px] rounded-full' }[size]
  return (
    <button
      {...rest}
      onClick={(e) => { haptic(8); onClick?.(e) }}
      className={`${v} ${s} inline-flex items-center justify-center gap-2 transition disabled:opacity-40 disabled:pointer-events-none ${className}`}
    >
      {children}
    </button>
  )
}

export function Header({ title, onBack, right, large = false }: { title?: string; onBack?: () => void; right?: ReactNode; large?: boolean }) {
  return (
    <div className="pt-safe px-5 pb-1 flex items-center gap-3 min-h-[56px]">
      {onBack && (
        <button onClick={onBack} aria-label="Atrás" className="-ml-2 w-11 h-11 grid place-items-center rounded-full bg-s2 ring-1 ring-inset ring-white/10 active:bg-s3 text-white">
          <Icon name="back" />
        </button>
      )}
      {title && <h1 className={`flex-1 truncate ${large ? 'display text-[34px]' : 'text-[17px] font-semibold tracking-tight'}`}>{title}</h1>}
      {!title && <div className="flex-1" />}
      {right}
    </div>
  )
}

export const Label = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`text-[11.5px] font-semibold uppercase tracking-[0.1em] text-dim ${className}`}>{children}</div>
)

export function Chip({ children, active, onClick, className = '' }: { children: ReactNode; active?: boolean; onClick?: () => void; className?: string }) {
  const base = `inline-flex items-center h-10 px-4 rounded-full text-[14px] font-medium whitespace-nowrap transition ${active ? 'bg-white text-black' : 'bg-s2 text-white/85 ring-1 ring-inset ring-white/10'} ${className}`
  return onClick ? <button onClick={onClick} className={base}>{children}</button> : <span className={base}>{children}</span>
}

/** Hoja inferior de cristal. Se pinta en un portal para quedar siempre por encima de la barra de navegación. */
export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="bd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[3px]" />
          <motion.div key="sh" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 32, stiffness: 340 }}
            className="fixed left-0 right-0 bottom-0 z-50 glass-strong !bg-[rgba(14,18,23,.96)] rounded-t-[28px] max-h-[88dvh] flex flex-col">
            <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mt-2.5 shrink-0" />
            {title && <div className="display-b px-5 pt-3 pb-1 text-[24px]">{title}</div>}
            <div className="scroll px-5 pt-3 pb-safe pb-6 flex-1">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function Stat({ label, value, unit, className = '' }: { label: string; value: ReactNode; unit?: string; className?: string }) {
  return (
    <div className={className}>
      <div className="num text-[30px] font-semibold leading-none">
        {value}
        {unit && <span className="text-sm font-medium text-mute ml-1 tracking-normal">{unit}</span>}
      </div>
      <Label className="mt-1.5">{label}</Label>
    </div>
  )
}

export function Empty({ icon, title, text, children }: { icon: string; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center px-8 py-14 gap-3">
      <div className="w-14 h-14 rounded-full bg-s2 grid place-items-center text-glow"><Icon name={icon} size={26} /></div>
      <div className="display-b text-[22px]">{title}</div>
      <p className="text-mute text-[15px] leading-relaxed max-w-[300px]">{text}</p>
      {children && <div className="mt-3 flex flex-col gap-2 w-full max-w-[280px]">{children}</div>}
    </div>
  )
}

export function Row({ children, onClick, className = '' }: { children: ReactNode; onClick?: () => void; className?: string }) {
  const c = `w-full text-left flex items-center gap-3 py-3.5 border-b border-white/10 last:border-0 ${onClick ? 'active:bg-white/5' : ''} ${className}`
  return onClick ? <button onClick={onClick} className={c}>{children}</button> : <div className={c}>{children}</div>
}

export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)} className={`w-12 h-7 rounded-full p-0.5 transition ring-1 ring-inset ${on ? 'bg-glow ring-glow' : 'bg-s3 ring-white/10'}`}>
      <motion.div layout transition={{ type: 'spring', stiffness: 500, damping: 34 }} className={`w-6 h-6 rounded-full ${on ? 'bg-white ml-auto' : 'bg-white/60'}`} />
    </button>
  )
}

export function Ring({ value, size = 64, stroke = 6, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.09)" strokeWidth={stroke} fill="none" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} stroke="#ff6a1f" strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - Math.min(1, Math.max(0, value))) }} transition={{ duration: 0.9, ease: 'easeOut' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}
