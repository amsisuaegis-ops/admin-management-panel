"use client";

import { useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import AnchoredPopover from "@/components/shared/anchored-popover";

export type FormSelectOption = { value: string; label: string; disabled?: boolean };
type FormSelectProps = {
  name?: string;
  options: FormSelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  searchable?: boolean;
};

export default function FormSelect({
  name, options, value, defaultValue = "", onValueChange, placeholder = "انتخاب کنید",
  required = false, disabled = false, ariaLabel, className = "", searchable
}: FormSelectProps) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const selectedValue = value === undefined ? internalValue : value;
  const selected = options.find(option => option.value === selectedValue);
  const showSearch = searchable ?? options.length > 7;
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa");
    return normalized ? options.filter(option => option.label.toLocaleLowerCase("fa").includes(normalized)) : options;
  }, [options, query]);

  function choose(next: string) {
    if (value === undefined) setInternalValue(next);
    onValueChange?.(next);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="form-select-control">
      <AnchoredPopover
        open={open}
        onOpenChange={next => { setOpen(next); if (!next) setQuery(""); }}
        className="form-select-popover"
        side="bottom"
        align="start"
        sideOffset={6}
        trigger={
          <button
            ref={triggerRef}
            type="button"
            className={`form-select-trigger ${className}`}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-required={required}
          >
            <span className={selected ? "" : "is-placeholder"}>{selected?.label ?? placeholder}</span>
            <ChevronDown size={16} aria-hidden="true"/>
          </button>
        }
      >
        <div className="form-select-panel" dir="rtl">
          {showSearch && <label className="form-select-search"><Search size={15}/><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="جستجو در گزینه‌ها..." aria-label="جستجوی گزینه‌ها"/></label>}
          <div className="form-select-options" role="listbox" aria-label={ariaLabel ?? placeholder}>
            {filtered.map(option => (
              <button
                key={option.value} type="button" role="option"
                aria-selected={selectedValue === option.value}
                disabled={option.disabled}
                className={`form-select-option ${selectedValue === option.value ? "is-selected" : ""}`}
                onClick={() => choose(option.value)}
              >
                <span>{option.label}</span>
                {selectedValue === option.value && <Check size={15}/>}
              </button>
            ))}
            {!filtered.length && <p className="form-select-empty">گزینه‌ای پیدا نشد.</p>}
          </div>
        </div>
      </AnchoredPopover>
      <select
        className="form-select-validation" tabIndex={-1} aria-hidden="true"
        name={name} required={required} disabled={disabled} value={selectedValue}
        onChange={event => choose(event.target.value)}
        onInvalid={event => { event.preventDefault(); setOpen(true); triggerRef.current?.focus(); }}
      >
        <option value="">{placeholder}</option>
        {options.map(option => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      </select>
    </div>
  );
}
