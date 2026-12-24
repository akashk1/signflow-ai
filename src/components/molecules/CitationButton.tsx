export interface Citation {
  page: number;
  quote: string;
}

export function CitationButton({ citation, onJump }: { citation: Citation; onJump: (page: number) => void }) {
  return (
    <button
      onClick={() => onJump(citation.page)}
      title={citation.quote}
      className="block w-full truncate rounded-md border-l-2 border-indigo-400 bg-indigo-50 px-2 py-1 text-left text-xs text-slate-600 hover:bg-indigo-100"
    >
      <span className="font-medium text-indigo-700">p.{citation.page}</span> “{citation.quote.trim()}”
    </button>
  );
}
