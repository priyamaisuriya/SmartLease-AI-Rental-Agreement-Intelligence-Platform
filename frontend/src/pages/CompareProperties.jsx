import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  Check,
  Heart,
  MapPin,
  Plus,
  Search,
  X,
} from 'lucide-react';
import api from '../services/api';
import {
  clearCompareIds,
  getCompareIds,
  MAX_COMPARE_PROPERTIES,
  removeCompareId,
  subscribeCompareIds,
  toggleCompareId,
} from '../utils/propertyCompare';

const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const formatFurnishing = (f) => {
  if (f === 'furnished') return 'Furnished';
  if (f === 'semi_furnished') return 'Semi-Furnished';
  return 'Unfurnished';
};

const formatType = (t, custom) => {
  if (t === 'other' && custom) return custom;
  return t ? t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Property';
};

const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const CompareProperties = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [compareIds, setCompareIds] = useState(() => {
    const fromUrl = (searchParams.get('ids') || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, MAX_COMPARE_PROPERTIES);
    return fromUrl.length > 0 ? fromUrl : getCompareIds();
  });

  const [properties, setProperties] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [savedIds, setSavedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');

  useEffect(() => {
    return subscribeCompareIds(setCompareIds);
  }, []);

  const loadComparison = useCallback(async () => {
    if (compareIds.length === 0) {
      setProperties([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res = await api.get('/properties/compare', {
        params: { ids: compareIds.join(',') },
      });
      setProperties(res.data?.properties || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load properties for comparison.');
    } finally {
      setLoading(false);
    }
  }, [compareIds]);

  useEffect(() => {
    loadComparison();
    if (compareIds.length > 0) {
      setSearchParams({ ids: compareIds.join(',') }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }, [compareIds, loadComparison, setSearchParams]);

  useEffect(() => {
    const loadExtras = async () => {
      try {
        const [savedRes, allRes] = await Promise.all([
          api.get('/properties/saved'),
          api.get('/properties'),
        ]);
        setSavedIds(savedRes.data?.savedIds || []);
        setCatalog(allRes.data?.properties || []);
      } catch {
        // Optional picker data
      }
    };
    loadExtras();
  }, []);

  const handleToggleSave = async (propertyId) => {
    const wasSaved = savedIds.includes(propertyId);
    setSavedIds((prev) =>
      wasSaved ? prev.filter((id) => id !== propertyId) : [...prev, propertyId]
    );
    try {
      const res = await api.post(`/properties/saved/${propertyId}`);
      if (Array.isArray(res.data?.savedIds)) {
        setSavedIds(res.data.savedIds);
      }
    } catch {
      setSavedIds((prev) =>
        wasSaved ? [...prev, propertyId] : prev.filter((id) => id !== propertyId)
      );
    }
  };

  const handleAddProperty = (propertyId) => {
    const res = toggleCompareId(propertyId);
    if (res.ok && res.ids.length >= MAX_COMPARE_PROPERTIES) {
      setPickerOpen(false);
    }
  };

  const allAmenities = useMemo(() => {
    const set = new Set();
    properties.forEach((p) => {
      (p.amenities || []).forEach((a) => {
        if (a && a.trim()) set.add(a.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [properties]);

  const lowestRent = useMemo(() => {
    if (properties.length < 2) return null;
    const rents = properties.map((p) => Number(p.monthlyRent || 0));
    const min = Math.min(...rents);
    const max = Math.max(...rents);
    return min < max ? min : null;
  }, [properties]);

  const lowestDeposit = useMemo(() => {
    if (properties.length < 2) return null;
    const deps = properties.map((p) => Number(p.securityDeposit || 0));
    const min = Math.min(...deps);
    const max = Math.max(...deps);
    return min < max ? min : null;
  }, [properties]);

  const pickerList = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return catalog.filter((p) => {
      if (compareIds.includes(p._id)) return false;
      if (!q) return true;
      return [p.title, p.city, p.state, p.address]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [catalog, compareIds, pickerSearch]);

  return (
    <div className="fade-in max-w-6xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/properties"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-ink mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Properties
          </Link>
          <h1 className="font-display text-2xl font-bold text-ink flex items-center gap-2.5">
            <ArrowLeftRight className="w-6 h-6 text-lease-600" />
            Compare Properties
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Compare 2–3 shortlisted properties side-by-side across rent, deposit, furnishing, location, and amenities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {properties.length < MAX_COMPARE_PROPERTIES && (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-ink text-paper text-sm font-medium hover:bg-ink-dark cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-gold" />
              Add Property ({properties.length}/{MAX_COMPARE_PROPERTIES})
            </button>
          )}
          {properties.length > 0 && (
            <button
              type="button"
              onClick={clearCompareIds}
              className="px-3.5 py-2 rounded-lg border border-border bg-white text-sm font-medium text-ink hover:bg-paper cursor-pointer whitespace-nowrap"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-risk-red/30 bg-risk-red-bg px-4 py-3 text-sm text-risk-red">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-border rounded-2xl p-12 text-center text-sm text-text-muted">
          Loading comparison...
        </div>
      ) : properties.length === 0 ? (
        <div className="bg-white border border-border rounded-2xl p-12 text-center space-y-3">
          <ArrowLeftRight className="w-11 h-11 text-border mx-auto" />
          <h3 className="font-display text-lg font-semibold text-ink">
            Select 2–3 properties to compare
          </h3>
          <p className="text-sm text-text-muted max-w-md mx-auto">
            Click Compare on any listing in Find Properties or your Saved Wishlist, or add properties right here.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ink text-paper text-sm font-medium hover:bg-ink-dark cursor-pointer"
            >
              <Plus className="w-4 h-4 text-gold" />
              Pick Properties
            </button>
            <Link
              to="/saved"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border bg-paper text-sm font-medium text-ink hover:bg-paper-card"
            >
              <Heart className="w-4 h-4 text-risk-red" />
              Open Wishlist
            </Link>
          </div>
        </div>
      ) : (
        <>
          {properties.length === 1 && (
            <div className="rounded-xl border border-risk-amber/30 bg-risk-amber-bg px-4 py-3 text-sm text-ink flex flex-wrap items-center justify-between gap-3">
              <span>Add 1 or 2 more properties to see a side-by-side comparison.</span>
              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-ink text-paper text-xs font-semibold hover:bg-ink-dark cursor-pointer"
              >
                + Add Another Property
              </button>
            </div>
          )}

          {/* Comparison Matrix */}
          <div className="bg-white border border-border rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto scroll-thin">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-paper/40">
                    <th className="w-44 sm:w-52 p-4 align-top sticky left-0 bg-paper z-10 border-r border-border text-xs uppercase tracking-wider text-text-muted font-semibold">
                      Property Details
                    </th>
                    {properties.map((p) => {
                      const img = p.images?.[0]
                        ? p.images[0].startsWith('http')
                          ? p.images[0]
                          : `${API_ORIGIN}${p.images[0]}`
                        : '';
                      const isSaved = savedIds.includes(p._id);

                      return (
                        <th key={p._id} className="p-4 align-top min-w-[230px] font-normal">
                          <div className="space-y-3">
                            <div className="relative h-32 rounded-xl overflow-hidden bg-paper-card border border-border flex items-center justify-center">
                              {img ? (
                                <img
                                  src={img}
                                  alt={p.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Building2 className="w-8 h-8 text-text-faint" />
                              )}

                              <button
                                type="button"
                                onClick={() => removeCompareId(p._id)}
                                title="Remove from compare"
                                className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/95 text-ink hover:text-risk-red border border-border flex items-center justify-center shadow-sm cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleToggleSave(p._id)}
                                title={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                                className={`absolute top-2 left-2 w-7 h-7 rounded-full border flex items-center justify-center shadow-sm cursor-pointer ${
                                  isSaved
                                    ? 'bg-white text-risk-red border-risk-red/30'
                                    : 'bg-white/95 text-ink hover:text-risk-red border-border'
                                }`}
                              >
                                <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                              </button>
                            </div>

                            <div>
                              <Link
                                to={`/properties/${p._id}`}
                                className="font-display font-semibold text-base text-ink hover:text-lease-600 hover:underline line-clamp-1"
                              >
                                {p.title}
                              </Link>
                              <p className="text-xs text-text-muted flex items-center gap-1 mt-0.5 truncate">
                                <MapPin className="w-3 h-3 shrink-0" />
                                {[p.city, p.state].filter(Boolean).join(', ')}
                              </p>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[10.5px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                                  p.status === 'available'
                                    ? 'bg-good-50 text-good-700'
                                    : 'bg-risk-amber-bg text-risk-amber'
                                }`}
                              >
                                {p.status}
                              </span>

                              <Link
                                to={`/properties/${p._id}`}
                                className="px-3 py-1.5 rounded-lg bg-ink text-paper text-xs font-semibold hover:bg-ink-dark transition-colors whitespace-nowrap"
                              >
                                View & Book
                              </Link>
                            </div>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-border">
                  {/* Monthly Rent */}
                  <tr>
                    <td className="p-4 font-semibold text-ink sticky left-0 bg-paper z-10 border-r border-border">
                      Monthly Rent
                    </td>
                    {properties.map((p) => {
                      const isBest = lowestRent !== null && Number(p.monthlyRent) === lowestRent;
                      return (
                        <td key={p._id} className="p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-lg font-bold text-ink">
                              {money(p.monthlyRent)}
                            </span>
                            <span className="text-xs text-text-muted">/mo</span>
                            {isBest && (
                              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-good-50 text-good-700">
                                Lowest Rent
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Security Deposit */}
                  <tr>
                    <td className="p-4 font-semibold text-ink sticky left-0 bg-paper z-10 border-r border-border">
                      Security Deposit
                    </td>
                    {properties.map((p) => {
                      const isBest =
                        lowestDeposit !== null && Number(p.securityDeposit || 0) === lowestDeposit;
                      return (
                        <td key={p._id} className="p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-ink">{money(p.securityDeposit)}</span>
                            {isBest && (
                              <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-good-50 text-good-700">
                                Lowest Deposit
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Move-In Total */}
                  <tr>
                    <td className="p-4 font-semibold text-ink sticky left-0 bg-paper z-10 border-r border-border">
                      Est. Move-In Cost
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 text-ink font-medium">
                        {money(Number(p.monthlyRent || 0) + Number(p.securityDeposit || 0))}
                        <span className="block text-[11px] text-text-muted">
                          1st month rent + deposit
                        </span>
                      </td>
                    ))}
                  </tr>

                  {/* City & Location */}
                  <tr>
                    <td className="p-4 font-semibold text-ink sticky left-0 bg-paper z-10 border-r border-border">
                      City & Address
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 text-ink">
                        <div className="font-medium">
                          {[p.city, p.state].filter(Boolean).join(', ') || '—'}
                        </div>
                        <div className="text-xs text-text-muted mt-0.5">{p.address || '—'}</div>
                        {p.landmark && (
                          <div className="text-[11px] text-text-faint mt-0.5">
                            Near {p.landmark}
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Furnished Status */}
                  <tr>
                    <td className="p-4 font-semibold text-ink sticky left-0 bg-paper z-10 border-r border-border">
                      Furnished Status
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4">
                        <span
                          className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${
                            p.furnishing === 'furnished'
                              ? 'bg-lease-50 text-lease-700 border border-lease-200'
                              : p.furnishing === 'semi_furnished'
                              ? 'bg-risk-amber-bg text-risk-amber'
                              : 'bg-paper-card text-text-muted border border-border'
                          }`}
                        >
                          {formatFurnishing(p.furnishing)}
                        </span>
                      </td>
                    ))}
                  </tr>

                  {/* Type & Dimensions */}
                  <tr>
                    <td className="p-4 font-semibold text-ink sticky left-0 bg-paper z-10 border-r border-border">
                      Type & Size
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 text-ink space-y-0.5">
                        <div className="font-medium">
                          {formatType(p.propertyType, p.customPropertyType)}
                        </div>
                        <div className="text-xs text-text-muted">
                          {p.bedrooms || 0} Bed · {p.bathrooms || 0} Bath
                          {p.area ? ` · ${p.area} sq.ft` : ''}
                        </div>
                      </td>
                    ))}
                  </tr>

                  {/* Lease Duration & Availability */}
                  <tr>
                    <td className="p-4 font-semibold text-ink sticky left-0 bg-paper z-10 border-r border-border">
                      Lease Terms
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 text-xs text-ink space-y-0.5">
                        <div>
                          Duration: <strong>{p.minDuration || 1}–{p.maxDuration || 120} mo</strong>
                        </div>
                        <div className="text-text-muted">
                          Available:{' '}
                          {p.availableFrom
                            ? new Date(p.availableFrom).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : 'Immediate'}
                        </div>
                      </td>
                    ))}
                  </tr>

                  {/* Landlord */}
                  <tr>
                    <td className="p-4 font-semibold text-ink sticky left-0 bg-paper z-10 border-r border-border">
                      Landlord
                    </td>
                    {properties.map((p) => (
                      <td key={p._id} className="p-4 text-ink">
                        <div className="font-medium">{p.landlord?.name || 'Verified Landlord'}</div>
                      </td>
                    ))}
                  </tr>

                  {/* Amenities Section Header */}
                  <tr className="bg-paper-card/70">
                    <td
                      colSpan={properties.length + 1}
                      className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-text-muted"
                    >
                      Amenities Comparison ({allAmenities.length})
                    </td>
                  </tr>

                  {allAmenities.length === 0 ? (
                    <tr>
                      <td className="p-4 font-medium text-text-muted sticky left-0 bg-paper z-10 border-r border-border">
                        Amenities
                      </td>
                      {properties.map((p) => (
                        <td key={p._id} className="p-4 text-xs text-text-muted">
                          None specified
                        </td>
                      ))}
                    </tr>
                  ) : (
                    allAmenities.map((amenity) => (
                      <tr key={amenity}>
                        <td className="px-4 py-3 text-sm text-ink sticky left-0 bg-paper z-10 border-r border-border">
                          {amenity}
                        </td>
                        {properties.map((p) => {
                          const has = (p.amenities || []).some(
                            (a) => a.trim().toLowerCase() === amenity.toLowerCase()
                          );
                          return (
                            <td key={p._id} className="px-4 py-3">
                              {has ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-good-700">
                                  <Check className="w-4 h-4" />
                                  Included
                                </span>
                              ) : (
                                <span className="text-xs text-text-faint">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Property Picker Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-lease-800/20 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-border w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-border flex items-center justify-between bg-paper/50">
              <div>
                <h3 className="font-display font-semibold text-lg text-ink">Add Property to Compare</h3>
                <p className="text-xs text-text-muted mt-0.5">
                  Select up to {MAX_COMPARE_PROPERTIES} properties side-by-side.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-1.5 rounded-lg text-text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-border">
              <div className="relative">
                <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search available properties by title or city..."
                  className="w-full pl-9 pr-3 py-2 bg-paper border border-border rounded-lg text-sm text-ink focus:outline-none focus:border-lease-500"
                />
              </div>
            </div>

            <div className="p-4 overflow-y-auto scroll-thin space-y-2.5 flex-1">
              {pickerList.length === 0 ? (
                <p className="py-8 text-center text-sm text-text-muted">
                  No additional properties available to add.
                </p>
              ) : (
                pickerList.map((p) => (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => handleAddProperty(p._id)}
                    className="w-full text-left p-3 rounded-xl border border-border hover:border-lease-500 hover:bg-paper/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-ink truncate">{p.title}</div>
                      <div className="text-xs text-text-muted truncate mt-0.5">
                        {[p.city, p.state].filter(Boolean).join(', ')} · {formatFurnishing(p.furnishing)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold text-sm text-ink">{money(p.monthlyRent)}/mo</div>
                      <div className="text-[11px] text-lease-600 font-medium">+ Add</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompareProperties;
