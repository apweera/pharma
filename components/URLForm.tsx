"use client";

import { FormEvent, useState } from "react";

interface URLFormProps {
  onSubmit: (url: string) => void;
  loading: boolean;
}

const SAMPLES = [
  "https://www.humira.com",
  "https://www.ozempic.com",
  "https://www.eliquis.com",
];

export function URLForm({ onSubmit, loading }: URLFormProps) {
  const [value, setValue] = useState("");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!value.trim() || loading) return;
    onSubmit(value.trim());
  }

  return (
    <form onSubmit={handleSubmit} className="card p-5 sm:p-6">
      <label
        htmlFor="url"
        className="block text-sm font-medium text-slate-700 mb-2"
      >
        Pharma brand website URL
      </label>
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          id="url"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="e.g. https://www.brand-name.com"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={loading}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-500"
        />
        <button
          type="submit"
          disabled={loading || !value.trim()}
          className="inline-flex items-center justify-center rounded-xl bg-brand-600 px-5 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-brand-700 active:bg-brand-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <Spinner /> Analyzing…
            </span>
          ) : (
            "Analyze"
          )}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="font-medium text-slate-600">Try:</span>
        {SAMPLES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => !loading && setValue(s)}
            className="rounded-full border border-slate-200 bg-white px-2.5 py-1 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
            disabled={loading}
          >
            {s.replace(/^https?:\/\//, "")}
          </button>
        ))}
      </div>
    </form>
  );
}

function Spinner() {
  return (
    <svg
      aria-hidden
      className="h-4 w-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      />
    </svg>
  );
}
