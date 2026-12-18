import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  APIProvider,
  Map as GoogleMapView,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMapsLibrary,
  useAdvancedMarkerRef,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  X,
  Search,
  MapPin,
  Navigation,
  ExternalLink,
  Star,
  AlertCircle,
  Loader2,
  Compass,
} from 'lucide-react';
import { recordPluginUsageClient } from '../utils/workspacePluginService';

interface GoogleMapsExplorerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
  userId?: string | null;
}

interface DiscoveredPlaceItem {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  ratingCount?: number;
  googleMapsUri?: string;
}

const DEFAULT_CENTER = { lat: 28.6139, lng: 77.209 }; // New Delhi default

const QUICK_CATEGORIES = [
  { label: 'Public Libraries', query: 'public libraries' },
  { label: 'Study Cafes', query: 'quiet study cafe with wifi' },
  { label: 'Bookstores', query: 'academic bookstores' },
  { label: 'Universities', query: 'universities and colleges' },
];

const PlaceMarkerWithInfo: React.FC<{
  place: DiscoveredPlaceItem;
  isSelected: boolean;
  onSelect: () => void;
  onCloseInfo: () => void;
}> = ({ place, isSelected, onSelect, onCloseInfo }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lng }}
        onClick={onSelect}
        title={place.name}
      >
        <Pin
          background={isSelected ? '#0284C7' : '#0EA5E9'}
          borderColor={isSelected ? '#0369A1' : '#0284C7'}
          glyphColor="#FFFFFF"
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onCloseInfo} maxWidth={260}>
          <div className="p-1 text-slate-900">
            <p className="text-xs font-bold leading-snug">{place.name}</p>
            <p className="mt-0.5 text-[11px] text-slate-600 leading-snug">
              {place.address}
            </p>
            {typeof place.rating === 'number' && (
              <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                <span>
                  {place.rating.toFixed(1)}
                  {place.ratingCount ? ` (${place.ratingCount})` : ''}
                </span>
              </p>
            )}
            {place.googleMapsUri && (
              <a
                href={place.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 hover:underline"
              >
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const MapsExplorerInner: React.FC<{
  initialQuery?: string;
  userId?: string | null;
}> = ({ initialQuery, userId }) => {
  const placesLib = useMapsLibrary('places');
  const map = useMap();

  const [queryText, setQueryText] = useState(initialQuery || 'public libraries');
  const [center, setCenter] = useState<{ lat: number; lng: number }>(DEFAULT_CENTER);
  const [places, setPlaces] = useState<DiscoveredPlaceItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [locationHint, setLocationHint] = useState<string>('Default View (New Delhi)');

  const lastSearchedKeyRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const runPlaceSearch = useCallback(
    async (text: string, biasCenter: { lat: number; lng: number }, force = false) => {
      const clean = text.trim();
      if (!clean || !placesLib) return;

      const reqKey = `${clean.toLowerCase()}@${biasCenter.lat.toFixed(2)},${biasCenter.lng.toFixed(2)}`;
      if (!force && lastSearchedKeyRef.current === reqKey) return;
      lastSearchedKeyRef.current = reqKey;

      const reqId = ++requestIdRef.current;
      setIsSearching(true);
      setErrorMsg(null);

      try {
        const { places: found } = await placesLib.Place.searchByText({
          textQuery: clean,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'googleMapsURI',
          ],
          maxResultCount: 10,
          locationBias: {
            center: biasCenter,
            radius: 15000,
          },
        });

        if (reqId !== requestIdRef.current) return;

        const mapped: DiscoveredPlaceItem[] = (found || [])
          .filter((p) => Boolean(p.location))
          .map((p) => ({
            id: String(p.id || Math.random()),
            name: String(p.displayName || 'Unnamed Place'),
            address: String(p.formattedAddress || 'Address unavailable'),
            lat: p.location!.lat(),
            lng: p.location!.lng(),
            rating: typeof p.rating === 'number' ? p.rating : undefined,
            ratingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
            googleMapsUri: p.googleMapsURI || undefined,
          }));

        setPlaces(mapped);
        if (mapped.length > 0) {
          setSelectedId(mapped[0].id);
          const firstLoc = { lat: mapped[0].lat, lng: mapped[0].lng };
          setCenter(firstLoc);
          if (map) {
            map.panTo(firstLoc);
            map.setZoom(13);
          }
        } else {
          setSelectedId(null);
        }
        void recordPluginUsageClient('google_maps', userId);
      } catch (err: any) {
        if (reqId !== requestIdRef.current) return;
        const msg = err?.message || String(err || 'Places lookup failed.');
        if (
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('Quota')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setErrorMsg('Google Maps quota limit reached. Please try again later or upgrade billing.');
        } else {
          setErrorMsg(msg);
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setIsSearching(false);
        }
      }
    },
    [placesLib, map, userId]
  );

  // Run one initial search once placesLib loads
  useEffect(() => {
    if (placesLib && lastSearchedKeyRef.current === null) {
      void runPlaceSearch(queryText, center);
    }
  }, [placesLib, queryText, center, runPlaceSearch]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Browser geolocation is unavailable.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setCenter(coords);
        setLocationHint('Centered on Your Location');
        if (map) {
          map.panTo(coords);
          map.setZoom(13);
        }
        void runPlaceSearch(queryText, coords, true);
      },
      () => {
        setErrorMsg('Location permission denied. You can still search any city by name.');
      },
      { enableHighAccuracy: false, timeout: 7000 }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runPlaceSearch(queryText, center, true);
  };

  const selectedPlace = places.find((p) => p.id === selectedId) || null;

  return (
    <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
      {/* Left Column: Search + Real Results List */}
      <div className="flex w-full flex-col border-b border-slate-200 bg-white lg:w-[340px] lg:border-b-0 lg:border-r">
        <form onSubmit={handleSubmit} className="space-y-2.5 border-b border-slate-200 p-3.5">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Search libraries, cafes, campuses..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching || !placesLib}
              className="rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
            >
              {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_CATEGORIES.map((cat) => (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => {
                    setQueryText(cat.query);
                    void runPlaceSearch(cat.query, center, true);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition cursor-pointer"
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-0.5 text-[11px] text-slate-500">
            <span className="truncate">{locationHint}</span>
            <button
              type="button"
              onClick={handleUseMyLocation}
              className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:text-sky-700 cursor-pointer shrink-0"
            >
              <Navigation className="h-3 w-3" />
              <span>Use My Location</span>
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="mx-3 mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <div className="flex-1">
              <p>{errorMsg}</p>
              <button
                type="button"
                onClick={() => void runPlaceSearch(queryText, center, true)}
                className="mt-1 font-semibold underline cursor-pointer"
              >
                Retry Search
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[220px] lg:max-h-none">
          {isSearching ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse rounded-xl border border-slate-100 bg-slate-50 p-3">
                  <div className="h-3.5 w-2/3 rounded bg-slate-200" />
                  <div className="mt-2 h-2.5 w-full rounded bg-slate-200" />
                </div>
              ))}
            </div>
          ) : places.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center text-slate-400">
              <Compass className="h-7 w-7 text-slate-300 mb-2" />
              <p className="text-xs font-medium text-slate-600">No places loaded yet</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Enter a city or study spot query above.
              </p>
            </div>
          ) : (
            places.map((p) => {
              const active = p.id === selectedId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    const loc = { lat: p.lat, lng: p.lng };
                    setCenter(loc);
                    if (map) {
                      map.panTo(loc);
                      map.setZoom(15);
                    }
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                    active
                      ? 'border-sky-500 bg-sky-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 leading-snug">{p.name}</p>
                    {typeof p.rating === 'number' && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600 shrink-0 tabular-nums">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                        {p.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 leading-snug line-clamp-2">
                    {p.address}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Column: Interactive Map Container with Explicit Height */}
      <div className="relative flex-1 bg-slate-100 h-[340px] sm:h-[420px] lg:h-auto min-h-[340px]">
        <GoogleMapView
          defaultCenter={DEFAULT_CENTER}
          defaultZoom={12}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          gestureHandling="greedy"
          style={{ width: '100%', height: '100%' }}
        >
          {places.map((p) => (
            <PlaceMarkerWithInfo
              key={p.id}
              place={p}
              isSelected={p.id === selectedId}
              onSelect={() => setSelectedId(p.id)}
              onCloseInfo={() => setSelectedId(null)}
            />
          ))}
        </GoogleMapView>

        {selectedPlace && (
          <div className="pointer-events-auto absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-sm rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">{selectedPlace.name}</p>
                <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-600">
                  {selectedPlace.address}
                </p>
              </div>
              {selectedPlace.googleMapsUri && (
                <a
                  href={selectedPlace.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-700 shrink-0"
                >
                  <span>Directions</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const GoogleMapsExplorerModal: React.FC<GoogleMapsExplorerModalProps> = React.memo(
  ({ isOpen, onClose, initialQuery, userId }) => {
    if (!isOpen) return null;

    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-0 sm:p-4">
        <div
          className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs"
          onClick={onClose}
          aria-hidden="true"
        />

        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gmp-explorer-title"
          className="relative z-10 flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[88vh] sm:max-h-[760px] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-slate-200 animate-fadeIn"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 border border-sky-200">
                <MapPin className="h-4 w-4" />
              </div>
              <div>
                <h2 id="gmp-explorer-title" className="text-sm sm:text-base font-bold text-slate-900">
                  Google Maps Study & Place Explorer
                </h2>
                <p className="text-[11px] text-slate-500">
                  Discover libraries, quiet study cafes, bookstores & campuses via Places API (New)
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label="Close Maps Explorer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          {!apiKey ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <AlertCircle className="h-8 w-8 text-amber-500 mb-2" />
              <p className="text-sm font-bold text-slate-900">
                Google Maps API key not found
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                VITE_GOOGLE_MAPS_API_KEY is missing from your environment secrets.
              </p>
            </div>
          ) : (
            <APIProvider apiKey={apiKey} libraries={['places', 'marker']}>
              <MapsExplorerInner initialQuery={initialQuery} userId={userId} />
            </APIProvider>
          )}

          {/* Compliance Attribution Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 text-[10px] text-slate-500 shrink-0">
            <span>
              Powered by Google Maps Platform (@vis.gl/react-google-maps & Places API New)
            </span>
            <a
              href="https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-600 hover:underline"
            >
              Google Maps Platform Terms & End User Policy
            </a>
          </div>
        </div>
      </div>
    );
  }
);
