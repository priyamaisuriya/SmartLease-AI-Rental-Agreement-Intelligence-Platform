import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  Building2,
  Check,
  Heart,
  MapPin,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import api from '../services/api';
import CompareFloatingBar from '../components/common/CompareFloatingBar';
import {
  clearCompareIds,
  getCompareIds,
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

const formatType = (t) =>
  t ? t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Property';

const SavedProperties = () => {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [compareIds, setCompareIds] = useState(() => getCompareIds());

  const loadSaved = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/properties/saved');
      setProperties(res.data?.properties || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load saved properties.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSaved();
    return subscribeCompareIds(setCompareIds);
  }, [loadSaved]);

  const handleUnsave = async (propertyId) => {
    const previous = properties;
    setProperties((list) => list.filter((p) => p._id !== propertyId));
    try {
      await api.post(`/properties/saved/${propertyId}`);
    } catch {
      setProperties(previous);
      setError('Failed to remove property from wishlist.');
    }
  };

  const handleToggleCompare = (propertyId) => {
    const res = toggleCompareId(propertyId);
    if (!res.ok && res.reason === 'max') {
      setNotice('You can compare up to 3 properties at a time. Remove one first.');
      return;
    }
    setNotice('');
  };

  return (
    <div className="fade-in max-w-6xl mx-auto space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink flex items-center gap-2.5">
            <Heart className="w-6 h-6 text-risk-red fill-current" />
            Saved Properties
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Shortlist your favorite rentals and select 2–3 properties to compare side-by-side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {compareIds.length >= 2 && (
            <Link
              to={`/compare?ids=${compareIds.join(',')}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gold text-ink-dark text-sm font-semibold hover:bg-gold-soft transition-colors whitespace-nowrap"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Compare Selected ({compareIds.length})
            </Link>
          )}
          <Link
            to="/properties"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-ink text-paper text-sm font-medium hover:bg-ink-dark transition-colors whitespace-nowrap"
          >
            <Search className="w-4 h-4 text-gold" />
            Browse Properties
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-risk-red/30 bg-risk-red-bg px-4 py-3 text-sm text-risk-red">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-risk-amber/30 bg-risk-amber-bg px-4 py-3 text-xs font-medium text-ink flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-text-muted hover:text-ink cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-border rounded-2xl p-12 text-center text-sm text-text-muted">
          Loading your wishlist...
        </div>
      ) : properties.length === 0 ? (
        <div className="bg-white border border-border rounded-2xl p-12 text-center space-y-3">
          <Heart className="w-11 h-11 text-border mx-auto" />
          <h3 className="font-display text-lg font-semibold text-ink">No saved properties yet</h3>
          <p className="text-sm text-text-muted max-w-md mx-auto">
            Tap the heart icon on any listing in Find Properties to bookmark it here for quick booking or comparison.
          </p>
          <div className="pt-2">
            <Link
              to="/properties"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-ink text-paper text-sm font-medium hover:bg-ink-dark transition-colors"
            >
              <Search className="w-4 h-4 text-gold" />
              Explore Properties
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {properties.map((p) => {
            const img = p.images?.[0]
              ? p.images[0].startsWith('http')
                ? p.images[0]
                : `${API_ORIGIN}${p.images[0]}`
              : '';
            const isAvailable = p.status === 'available';
            const inCompare = compareIds.includes(p._id);

            return (
              <div
                key={p._id}
                className="bg-white border border-border rounded-2xl overflow-hidden shadow-sm flex flex-col hover:border-lease-500/40 transition-colors"
              >
                <div className="relative h-44 bg-paper-card flex items-center justify-center overflow-hidden">
                  {img ? (
                    <img
                      src={img}
                      alt={p.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Building2 className="w-10 h-10 text-text-faint" />
                  )}

                  <span
                    className={`absolute top-3 left-3 text-[10.5px] font-bold uppercase px-2.5 py-1 rounded-full text-white ${
                      isAvailable ? 'bg-risk-green/90' : 'bg-risk-amber/90'
                    }`}
                  >
                    {isAvailable ? 'Available' : 'Unavailable'}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleUnsave(p._id)}
                    title="Remove from wishlist"
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white text-risk-red border border-risk-red/30 shadow flex items-center justify-center hover:bg-risk-red-bg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <span className="absolute bottom-3 right-3 bg-ink/90 text-paper-card font-serif text-sm font-semibold px-3 py-1 rounded-md">
                    ₹{Number(p.monthlyRent || 0).toLocaleString('en-IN')}
                    <span className="text-[10.5px] font-sans text-text-faint">/mo</span>
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/properties/${p._id}`}
                      className="font-semibold text-base text-ink hover:text-lease-600 hover:underline block truncate"
                    >
                      {p.title}
                    </Link>
                    <p className="text-xs text-text-muted flex items-center gap-1 mt-1 truncate">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {[p.city, p.state].filter(Boolean).join(', ') || 'Location N/A'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-paper rounded-xl p-3 border border-border/60">
                    <div>
                      <span className="text-text-muted block">Deposit</span>
                      <span className="font-semibold text-ink">
                        ₹{Number(p.securityDeposit || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-text-muted block">Furnishing</span>
                      <span className="font-medium text-ink">{formatFurnishing(p.furnishing)}</span>
                    </div>
                    <div>
                      <span className="text-text-muted block">Size</span>
                      <span className="font-medium text-ink">
                        {p.bedrooms > 0 ? `${p.bedrooms} BHK` : formatType(p.propertyType)}
                      </span>
                    </div>
                    <div>
                      <span className="text-text-muted block">Amenities</span>
                      <span className="font-medium text-ink">
                        {(p.amenities || []).length} listed
                      </span>
                    </div>
                  </div>

                  {(p.amenities || []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {p.amenities.slice(0, 3).map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-paper-card text-ink border border-border"
                        >
                          <Sparkles className="w-2.5 h-2.5 text-gold-deep" />
                          {item}
                        </span>
                      ))}
                      {p.amenities.length > 3 && (
                        <span className="text-[11px] text-text-muted px-1 py-0.5">
                          +{p.amenities.length - 3} more
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-auto pt-3 border-t border-border flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleCompare(p._id)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        inCompare
                          ? 'bg-lease-50 border-lease-500 text-lease-700'
                          : 'bg-paper border-border text-ink hover:bg-paper-card'
                      }`}
                    >
                      {inCompare ? <Check className="w-3.5 h-3.5" /> : <ArrowLeftRight className="w-3.5 h-3.5" />}
                      {inCompare ? 'Comparing' : 'Compare'}
                    </button>

                    <Link
                      to={`/properties/${p._id}`}
                      className="flex-1 text-center px-3 py-2 rounded-lg bg-ink text-paper text-xs font-semibold hover:bg-ink-dark transition-colors whitespace-nowrap"
                    >
                      View & Book
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CompareFloatingBar
        selectedProperties={properties}
        compareIds={compareIds}
        onRemove={removeCompareId}
        onClear={clearCompareIds}
      />
    </div>
  );
};

export default SavedProperties;
