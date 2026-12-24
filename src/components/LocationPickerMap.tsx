import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, ExternalLink, MapPin, Navigation } from 'lucide-react';
import { BAGHDAD_DISTRICTS } from '../data/catalog';
import { buildGoogleMapsLink } from '../utils/delivery';

interface LocationPickerMapProps {
  shopLat: number;
  shopLng: number;
  shopName: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  distanceKm: number;
  district: string;
  onLocationChange: (coords: {
    lat: number;
    lng: number;
    accuracyMeters: number;
    district?: string;
  }) => void;
  compact?: boolean;
}

export function LocationPickerMap({
  shopLat,
  shopLng,
  shopName,
  lat,
  lng,
  accuracyMeters,
  distanceKm,
  district,
  onLocationChange,
  compact = false,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const shopMarkerRef = useRef<L.Marker | null>(null);
  const customerMarkerRef = useRef<L.Marker | null>(null);
  const lineRef = useRef<L.Polyline | null>(null);

  const [locating, setLocating] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [tilesFailed, setTilesFailed] = useState(false);

  const callbackRef = useRef(onLocationChange);
  callbackRef.current = onLocationChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 13,
      zoomControl: true,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      },
    );

    let tileErrors = 0;
    tileLayer.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors >= 4) {
        setTilesFailed(true);
      }
    });
    tileLayer.addTo(map);

    const shopIcon = L.divIcon({
      className: 'custom-shop-pin',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#1A1817;color:#FFFFFF;border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,0.28);">م</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    const customerIcon = L.divIcon({
      className: 'custom-customer-pin',
      html: `<div style="width:32px;height:32px;border-radius:9999px;background:#1B5E3C;color:#FFFFFF;border:3px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;box-shadow:0 3px 10px rgba(27,94,60,0.45);">ز</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    const shopMarker = L.marker([shopLat, shopLng], { icon: shopIcon })
      .addTo(map)
      .bindTooltip(`موقع المحل: ${shopName}`, { direction: 'top' });

    const customerMarker = L.marker([lat, lng], {
      icon: customerIcon,
      draggable: true,
    })
      .addTo(map)
      .bindTooltip('اسحب الدبوس أو اضغط على الخريطة لتحديد موقع التوصيل', {
        direction: 'top',
      });

    const line = L.polyline(
      [
        [shopLat, shopLng],
        [lat, lng],
      ],
      {
        color: '#1B5E3C',
        weight: 2,
        dashArray: '6 6',
        opacity: 0.75,
      },
    ).addTo(map);

    customerMarker.on('dragend', () => {
      const pos = customerMarker.getLatLng();
      callbackRef.current({
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
        accuracyMeters: 15,
      });
      setGeoMessage('تم تحديث الموقع بدقة من الخريطة.');
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      callbackRef.current({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
        accuracyMeters: 15,
      });
      setGeoMessage('تم تثبيت الدبوس على النقطة المختارة.');
    });

    mapRef.current = map;
    shopMarkerRef.current = shopMarker;
    customerMarkerRef.current = customerMarker;
    lineRef.current = line;

    // Ensure proper layout inside drawers / tabs
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update markers and connecting line when coordinates change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    shopMarkerRef.current?.setLatLng([shopLat, shopLng]);
    customerMarkerRef.current?.setLatLng([lat, lng]);
    lineRef.current?.setLatLngs([
      [shopLat, shopLng],
      [lat, lng],
    ]);

    const bounds = L.latLngBounds([
      [shopLat, shopLng],
      [lat, lng],
    ]);
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [shopLat, shopLng, lat, lng]);

  function handleUseGPS() {
    if (!navigator.geolocation) {
      setGeoMessage('متصفحك لا يدعم تحديد الموقع التلقائي، اختر منطقتك أو انقر على الخريطة.');
      return;
    }
    setLocating(true);
    setGeoMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const accuracy = Math.round(pos.coords.accuracy || 10);
        onLocationChange({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: accuracy,
        });
        setGeoMessage(`تم التقاط موقعك عبر GPS بدقة تقريبية ±${accuracy} متر.`);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoMessage('تم رفض إذن الموقع. يمكنك النقر مباشرة على الخريطة أو اختيار المنطقة.');
        } else {
          setGeoMessage('تعذر التقاط إشارة GPS حالياً. حدد موقعك على الخريطة يدوياً.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  function handleDistrictSelect(presetName: string) {
    const preset = BAGHDAD_DISTRICTS.find((d) => d.name === presetName);
    if (!preset) return;
    onLocationChange({
      lat: preset.lat,
      lng: preset.lng,
      accuracyMeters: 250,
      district: preset.name,
    });
    setGeoMessage(`تم نقل الدبوس إلى ${preset.name}. يمكنك تحريكه للباب بالضبط.`);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleUseGPS}
          disabled={locating}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#154A2F] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{locating ? 'جاري تحديد موقعك...' : 'تحديد موقعي التلقائي (GPS)'}</span>
        </button>

        <div className="flex items-center gap-3 text-xs text-[#5E5A56] tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Navigation className="w-3.5 h-3.5 text-[#1B5E3C]" />
            <span>{distanceKm.toFixed(1)} كم عن المحل</span>
          </span>
          <a
            href={buildGoogleMapsLink(lat, lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#1B5E3C] hover:underline whitespace-nowrap"
          >
            <span>خرائط جوجل</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Quick district selector */}
      <div className="flex flex-wrap items-center gap-1.5">
        {BAGHDAD_DISTRICTS.slice(0, compact ? 5 : 8).map((d) => {
          const active = district === d.name;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => handleDistrictSelect(d.name)}
              className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#1A1817] text-white border-[#1A1817]'
                  : 'bg-white text-[#5E5A56] border-[#E5E4DF] hover:border-[#1A1817]/40 hover:text-[#1A1817]'
              }`}
            >
              {d.name}
            </button>
          );
        })}
      </div>

      {/* Interactive Map */}
      <div className="relative overflow-hidden rounded-lg border border-[#E5E4DF] bg-[#ECECE8]">
        <div
          ref={containerRef}
          className={compact ? 'h-52 w-full' : 'h-64 w-full'}
        />
        {tilesFailed && (
          <div className="absolute inset-x-0 bottom-0 bg-[#1A1817]/85 text-white text-xs px-3 py-2 flex items-center justify-between gap-2">
            <span>الخريطة غير متاحة دون اتصال، لا يزال حساب المسافة بالإحداثيات يعمل بدقة.</span>
            <span className="font-mono tabular-nums" dir="ltr">
              {lat.toFixed(4)}, {lng.toFixed(4)}
            </span>
          </div>
        )}
      </div>

      {/* Exact coordinates readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E5A56]">
        <div className="inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#1B5E3C]" />
          <span>الإحداثيات:</span>
          <span className="font-mono text-[#1A1817] tabular-nums" dir="ltr">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </span>
          {accuracyMeters > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">الدقة ±{accuracyMeters} م</span>
            </>
          )}
        </div>
        <span className="text-[11px] text-[#7A756F]">
          م = المحل · ز = موقع الزبون
        </span>
      </div>

      {geoMessage && (
        <p className="text-xs text-[#1B5E3C] bg-[#1B5E3C]/8 rounded-md px-3 py-2">
          {geoMessage}
        </p>
      )}
    </div>
  );
}
