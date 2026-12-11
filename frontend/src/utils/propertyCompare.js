export const MAX_COMPARE_PROPERTIES = 3;
const STORAGE_KEY = 'smartlease_compare_property_ids';
const COMPARE_EVENT = 'smartlease:compare-updated';

export const getCompareIds = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((id) => typeof id === 'string' && id))).slice(
      0,
      MAX_COMPARE_PROPERTIES
    );
  } catch {
    return [];
  }
};

const writeCompareIds = (ids) => {
  const next = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id))).slice(
    0,
    MAX_COMPARE_PROPERTIES
  );
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(COMPARE_EVENT, { detail: next }));
  return next;
};

export const toggleCompareId = (id) => {
  const current = getCompareIds();
  if (current.includes(id)) {
    const ids = writeCompareIds(current.filter((item) => item !== id));
    return { ok: true, added: false, ids };
  }
  if (current.length >= MAX_COMPARE_PROPERTIES) {
    return { ok: false, reason: 'max', ids: current };
  }
  const ids = writeCompareIds([...current, id]);
  return { ok: true, added: true, ids };
};

export const removeCompareId = (id) => {
  const current = getCompareIds();
  return writeCompareIds(current.filter((item) => item !== id));
};

export const clearCompareIds = () => writeCompareIds([]);

export const subscribeCompareIds = (callback) => {
  const handleCustom = (e) => callback(Array.isArray(e.detail) ? e.detail : getCompareIds());
  const handleStorage = (e) => {
    if (e.key === STORAGE_KEY) callback(getCompareIds());
  };
  window.addEventListener(COMPARE_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(COMPARE_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
};
