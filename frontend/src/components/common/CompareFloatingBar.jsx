import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, X } from 'lucide-react';
import { MAX_COMPARE_PROPERTIES } from '../../utils/propertyCompare';

const CompareFloatingBar = ({ selectedProperties = [], compareIds = [], onRemove, onClear }) => {
  const count = compareIds.length;
  if (count === 0) return null;

  const byId = new Map(selectedProperties.map((p) => [String(p._id), p]));

  return (
    <div className="fixed bottom-4 left-4 right-4 lg:left-[268px] z-40 flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-4xl bg-ink text-paper border border-gold/40 rounded-2xl shadow-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold uppercase tracking-wider shrink-0 mr-1">
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Compare ({count}/{MAX_COMPARE_PROPERTIES})</span>
          </div>

          {compareIds.map((id) => {
            const prop = byId.get(id);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-xs text-paper max-w-[190px]"
              >
                <span className="truncate">{prop?.title || 'Selected property'}</span>
                <button
                  type="button"
                  onClick={() => onRemove(id)}
                  className="text-ink-faint hover:text-white shrink-0 cursor-pointer"
                  aria-label="Remove from compare"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            );
          })}

          {count === 1 && (
            <span className="text-[11px] text-ink-faint">
              Select 1–2 more properties to compare
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClear}
            className="px-3 py-1.5 rounded-lg border border-white/20 text-xs font-medium text-ink-faint hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            Clear
          </button>

          {count >= 2 ? (
            <Link
              to={`/compare?ids=${compareIds.join(',')}`}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gold text-ink-dark text-xs font-bold hover:bg-gold-soft transition-colors whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Compare Now
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-white/10 text-xs font-medium text-ink-faint cursor-not-allowed whitespace-nowrap">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Compare Now
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default CompareFloatingBar;
