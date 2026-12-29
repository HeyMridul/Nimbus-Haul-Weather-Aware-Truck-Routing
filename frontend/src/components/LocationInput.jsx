import { useEffect, useId, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { searchLocations } from "../api";

export default function LocationInput({
  label,
  value,
  onChange,
  placeholder,
  active,
  onActivate,
}) {
  const listId = useId();
  const wrapRef = useRef(null);
  const timer = useRef(null);
  const [suggestions, setSuggestions] = useState([]);
  const [typed, setTyped] = useState(false);

  useEffect(() => {
    if (!active || !typed || value.trim().length < 3) {
      setSuggestions([]);
      return undefined;
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const results = await searchLocations(value);
        setSuggestions(results);
      } catch {
        setSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(timer.current);
  }, [active, typed, value]);

  useEffect(() => {
    if (!active) {
      setTyped(false);
      setSuggestions([]);
    }
  }, [active]);

  useEffect(() => {
    function onPointerDown(event) {
      if (!wrapRef.current?.contains(event.target)) {
        onActivate?.(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [onActivate]);

  const showList = active && typed && suggestions.length > 0;

  return (
    <div ref={wrapRef} className="min-w-0">
      <label className="block min-w-0">
        <span className="text-xs font-extrabold uppercase tracking-wide">{label}</span>
        <div className="mt-1 flex min-w-0 items-center gap-2 rounded-2xl border-[3px] border-ink bg-white px-3 py-2.5">
          <MapPin size={16} className="text-coral shrink-0" />
          <input
            className="w-full min-w-0 bg-transparent outline-none text-base sm:text-sm font-bold"
            value={value}
            placeholder={placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            onFocus={() => onActivate?.(true)}
            onChange={(e) => {
              setTyped(true);
              onActivate?.(true);
              onChange(e.target.value);
            }}
          />
        </div>
      </label>
      {showList && (
        <ul
          id={listId}
          className="mt-2 mb-1 w-full max-h-36 overflow-y-auto rounded-2xl border-[3px] border-ink bg-white"
        >
          {suggestions.map((item) => (
            <li key={`${item.lat}-${item.lon}-${item.label}`} className="border-b border-ink/10 last:border-b-0">
              <button
                type="button"
                className="w-full text-left px-3 py-2 text-xs font-bold hover:bg-sun"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(item.label);
                  setTyped(false);
                  setSuggestions([]);
                  onActivate?.(false);
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
