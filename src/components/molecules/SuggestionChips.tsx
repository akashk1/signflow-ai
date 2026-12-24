export function SuggestionChips({ items, onPick }: { items: string[]; onPick: (text: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((s) => (
        <button key={s} onClick={() => onPick(s)} className="rounded-full bg-slate-100 px-3 py-1 text-xs hover:bg-indigo-100">
          {s}
        </button>
      ))}
    </div>
  );
}
