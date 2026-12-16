import { useEffect, useRef, useState } from 'react';
import { ChevronDownIcon } from './Icons';

export default function CustomSelect({
  label,
  value,
  options,
  onChange,
  theme = 'light',
  footerAction,
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const rootRef = useRef(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (open) {
      setAnimateIn(false);
      requestAnimationFrame(() => setAnimateIn(true));
    } else {
      setAnimateIn(false);
    }
  }, [open]);

  useEffect(() => {
    const onOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const selected = options.find((o) => o.value === value) || options[0];
  const isDark = theme === 'dark';

  const dropdownStyle = isDark
    ? 'border-[#2D503E] bg-[#0B1712] text-[#F4F2EC]'
    : 'border-forest bg-[#F4F2EC] text-forest';

  return (
    <div ref={rootRef} className="relative">
      {label && (
        <span
          className={`mb-1.5 block font-mono text-[11px] uppercase tracking-wider ${
            isDark ? 'text-[#8CA395]' : 'text-[#4B5B51]'
          }`}
        >
          {label}
        </span>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`flex w-full items-center justify-between gap-3 rounded-sm border text-left transition-colors focus:outline-none ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2.5 text-sm'
        } ${
          isDark
            ? 'border-[#244132] bg-[#0F2018] text-[#F4F2EC] hover:border-[#497B60]'
            : 'border-linen bg-[#F4F2EC] text-forest hover:border-forest'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {selected?.badge && (
              <span
                className={`shrink-0 rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                  isDark
                    ? 'bg-[#173324] text-[#63A375]'
                    : 'bg-[#E3EFE7] text-[#1E5634]'
                }`}
              >
                {selected.badge}
              </span>
            )}
            <span className="truncate font-medium">
              {selected?.label || 'Select option'}
            </span>
          </div>
          {selected?.meta && !compact && (
            <span
              className={`mt-0.5 block truncate font-mono text-[11px] ${
                isDark ? 'text-[#8CA395]' : 'text-[#5D6E63]'
              }`}
            >
              {selected.meta}
            </span>
          )}
        </div>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          } ${isDark ? 'text-[#8CA395]' : 'text-[#55665B]'}`}
        />
      </button>

      {open && (
        <div
          ref={dropdownRef}
          className={`origin-menu absolute left-0 right-0 z-40 mt-1 max-h-64 overflow-y-auto rounded-sm ${dropdownStyle}`}
          style={{
            transformOrigin: 'top left',
            animation: animateIn ? 'originMenuIn 160ms cubic-bezier(0.22, 1, 0.36, 1) both' : 'originMenuOut 120ms ease-in both',
          }}
        >
          <ul className={`divide-y ${isDark ? 'divide-[#172C21]' : 'divide-linen'}`}>
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <li key={String(opt.value)}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors ${
                      isDark
                        ? isSelected
                          ? 'bg-[#163123] text-[#F4F2EC]'
                          : 'hover:bg-[#11241A]'
                        : isSelected
                        ? 'bg-[#E3EFE7] text-[#122119]'
                        : 'hover:bg-paper'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {opt.badge && (
                          <span
                            className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              isDark
                                ? 'bg-[#1D3C2B] text-[#63A375]'
                                : 'bg-paper text-moss'
                            }`}
                          >
                            {opt.badge}
                          </span>
                        )}
                        <span className="truncate text-xs font-semibold">
                          {opt.label}
                        </span>
                      </div>
                      {opt.meta && (
                        <span
                          className={`mt-0.5 block truncate font-mono text-[10.5px] ${
                            isDark ? 'text-[#8CA395]' : 'text-[#5D6E63]'
                          }`}
                        >
                          {opt.meta}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <span
                        className={`shrink-0 font-mono text-[10px] uppercase ${
                          isDark ? 'text-[#63A375]' : 'text-moss'
                        }`}
                      >
                        Active
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          {footerAction && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                footerAction.onClick();
              }}
              className={`w-full border-t px-3.5 py-2.5 text-left font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors ${
                isDark
                  ? 'border-[#244132] bg-[#0F2018] text-[#63A375] hover:bg-[#173023]'
                  : 'border-linen bg-paper text-moss hover:bg-[#E3EFE7]'
              }`}
            >
              {footerAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}