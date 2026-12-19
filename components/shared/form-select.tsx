"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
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
  popoverClassName?: string;
  searchable?: boolean;
};

export default function FormSelect({
  name, options, value, defaultValue = "", onValueChange, placeholder = "انتخاب کنید",
  required = false, disabled = false, ariaLabel, className = "", popoverClassName = "", searchable
}: FormSelectProps) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeValue, setActiveValue] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, "");
  const listId = `form-select-list-${id}`;
  const selectedValue = value === undefined ? internalValue : value;
  const selected = options.find(option => option.value === selectedValue);
  const showSearch = searchable ?? options.length > 7;

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa");
    return normalized
      ? options.filter(option => option.label.toLocaleLowerCase("fa").includes(normalized))
      : options;
  }, [options, query]);

  const enabled = filtered.filter(option => !option.disabled);
  const activeIndex = Math.max(0, enabled.findIndex(option => option.value === activeValue));
  const activeOption = enabled[activeIndex];

  useEffect(() => {
    if (!open || !activeValue) return;
    listRef.current?.querySelector<HTMLElement>(`[data-option-value="${CSS.escape(activeValue)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, activeValue, filtered]);

  // Keep the document stationary while a select list is open on touch devices.
  useEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    const body = document.body;
    const root = document.documentElement;
    const previousBody = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow
    };
    const previousRoot = {
      overflow: root.style.overflow,
      overscrollBehavior: root.style.overscrollBehavior
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    root.style.overscrollBehavior = "none";
    return () => {
      body.style.position = previousBody.position;
      body.style.top = previousBody.top;
      body.style.left = previousBody.left;
      body.style.right = previousBody.right;
      body.style.width = previousBody.width;
      body.style.overflow = previousBody.overflow;
      root.style.overflow = previousRoot.overflow;
      root.style.overscrollBehavior = previousRoot.overscrollBehavior;
      if (previousBody.position !== "fixed") window.scrollTo(0, scrollY);
    };
  }, [open]);

  function close() {
    setOpen(false);
    setQuery("");
  }

  function choose(next: string) {
    const option = options.find(item => item.value === next);
    if (!option || option.disabled) return;
    if (value === undefined) setInternalValue(next);
    onValueChange?.(next);
    close();
    triggerRef.current?.focus();
  }

  function moveActive(direction: number) {
    if (!enabled.length) return;
    const currentIndex = enabled.findIndex(option => option.value === activeValue);
    const nextIndex = currentIndex < 0
      ? 0
      : Math.min(enabled.length - 1, Math.max(0, currentIndex + direction));
    setActiveValue(enabled[nextIndex].value);
  }

  function handleListKeyDown(event: KeyboardEvent<HTMLDivElement | HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Home" && event.target !== searchRef.current) {
      event.preventDefault();
      if (enabled[0]) setActiveValue(enabled[0].value);
    } else if (event.key === "End" && event.target !== searchRef.current) {
      event.preventDefault();
      if (enabled.length) setActiveValue(enabled[enabled.length - 1].value);
    } else if (event.key === "Enter" || (event.key === " " && event.target === listRef.current)) {
      if (activeOption) {
        event.preventDefault();
        choose(activeOption.value);
      }
    }
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      const available = options.filter(option => !option.disabled);
      const initial = available.find(option => option.value === selectedValue) ?? available[0];
      setActiveValue(initial?.value ?? "");
    } else {
      setQuery("");
    }
    setOpen(next);
  }

  return (
    <div className="form-select-control">
      <AnchoredPopover
        open={open}
        onOpenChange={handleOpenChange}
        className={`form-select-popover ${popoverClassName}`.trim()}
        side="bottom"
        align="end"
        sideOffset={4}
        collisionPadding={12}
        onOpenAutoFocus={event => {
          event.preventDefault();
          if (showSearch) searchRef.current?.focus();
          else listRef.current?.focus();
        }}
        trigger={
          <button
            ref={triggerRef}
            type="button"
            className={`form-select-trigger ${className}`}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={listId}
            onKeyDown={event => {
              if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                handleOpenChange(true);
              }
            }}
          >
            <span className={selected ? "" : "is-placeholder"}>{selected?.label ?? placeholder}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        }
      >
        <div className="form-select-panel">
          {showSearch && (
            <div className="form-select-search">
              <Search size={15} aria-hidden="true" />
              <input
                ref={searchRef}
                value={query}
                onChange={event => {
                  setQuery(event.target.value);
                  const next = options.find(option => !option.disabled && option.label.toLocaleLowerCase("fa").includes(event.target.value.trim().toLocaleLowerCase("fa")));
                  setActiveValue(next?.value ?? "");
                }}
                onKeyDown={handleListKeyDown}
                placeholder="جستجو در گزینه‌ها..."
                aria-label="جستجوی گزینه‌ها"
                role="combobox"
                aria-autocomplete="list"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={listId}
                aria-activedescendant={activeOption ? `form-select-option-${id}-${activeIndex}` : undefined}
                autoComplete="off"
              />
            </div>
          )}
          <div
            ref={listRef}
            id={listId}
            className="form-select-options"
            role="listbox"
            aria-label={ariaLabel ?? placeholder}
            aria-activedescendant={!showSearch && activeOption ? `form-select-option-${id}-${activeIndex}` : undefined}
            tabIndex={showSearch ? -1 : 0}
            onKeyDown={handleListKeyDown}
          >
            {filtered.map(option => {
              const optionIndex = enabled.findIndex(item => item.value === option.value);
              const isActive = option.value === activeValue;
              const isSelected = selectedValue === option.value;
              return (
                <div
                  key={option.value}
                  id={optionIndex >= 0 ? `form-select-option-${id}-${optionIndex}` : undefined}
                  data-option-value={option.value}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled || undefined}
                  className={`form-select-option ${isSelected ? "is-selected" : ""} ${isActive ? "is-active" : ""}`}
                  onMouseEnter={() => !option.disabled && setActiveValue(option.value)}
                  onClick={() => choose(option.value)}
                >
                  <span>{option.label}</span>
                  {isSelected && <Check size={15} aria-hidden="true" />}
                </div>
              );
            })}
            {!filtered.length && <p className="form-select-empty">گزینه‌ای پیدا نشد.</p>}
          </div>
        </div>
      </AnchoredPopover>
      <select
        className="form-select-validation"
        tabIndex={-1}
        aria-hidden="true"
        name={name}
        required={required}
        disabled={disabled}
        value={selectedValue}
        onChange={event => choose(event.target.value)}
        onInvalid={event => {
          event.preventDefault();
          handleOpenChange(true);
          triggerRef.current?.focus();
        }}
      >
        <option value="">{placeholder}</option>
        {options.map(option => (
          <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>
        ))}
      </select>
    </div>
  );
}
