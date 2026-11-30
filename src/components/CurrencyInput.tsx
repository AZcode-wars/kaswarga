'use client';

interface CurrencyInputProps {
  value: string;
  onChange: (rawDigits: string) => void;
  placeholder?: string;
  required?: boolean;
  ariaLabel?: string;
  className?: string;
}

function formatThousands(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('id-ID');
}

export default function CurrencyInput({
  value,
  onChange,
  placeholder = '0',
  required = false,
  ariaLabel,
  className = '',
}: CurrencyInputProps) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <span className="pointer-events-none absolute left-3 select-none text-sm font-bold text-slate-500">
        Rp
      </span>
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        placeholder={placeholder}
        required={required}
        value={formatThousands(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          onChange(digits);
        }}
        className="min-h-[44px] w-full rounded-lg border border-slate-300 py-2 pl-10 pr-3 text-sm font-medium text-slate-950 tabular-nums"
      />
    </div>
  );
}
