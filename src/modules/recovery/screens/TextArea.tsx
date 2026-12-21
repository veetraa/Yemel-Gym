export function TextArea({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={5} aria-label="Datos de salud" className="mt-3 w-full bg-s1 rounded-2xl p-4 text-[15px] leading-snug placeholder:text-dim" />
}
