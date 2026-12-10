import { useEffect, useRef } from 'react'; import L from 'leaflet';
export default function MapView({ doctors, selectedId, onSelect, locate, className = 'h-full w-full' }) {
  const el = useRef(); const map = useRef(); const layer = useRef(); const markers = useRef({});
  useEffect(() => {
    map.current = L.map(el.current).setView([23.03, 72.57], 10);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => map.current.remove();
  }, []);
  useEffect(() => {
    layer.current.clearLayers(); markers.current = {};
    const clinics = new Map(doctors.map((d) => [d.clinic_id, d]));
    clinics.forEach((d, cid) => {
      if (d.lat == null) return;
      const m = L.circleMarker([d.lat, d.lng], { radius: 9, color: '#2F6BFF', fillColor: '#17B8E8', fillOpacity: 0.9, weight: 2 }).addTo(layer.current);
      m.bindPopup(`<strong>${d.clinic_name}</strong><br>${d.address}, ${d.city}<br><em>Demo clinic</em>`);
      m.on('click', () => onSelect?.(doctors.find((x) => x.clinic_id === cid)));
      markers.current[cid] = m;
    });
    const pts = [...clinics.values()].filter((d) => d.lat != null).map((d) => [d.lat, d.lng]);
    if (pts.length > 1) map.current.fitBounds(L.latLngBounds(pts), { padding: [30, 30] });
    else if (pts.length === 1) map.current.setView(pts[0], 13);
  }, [doctors]);
  useEffect(() => {
    const d = doctors.find((x) => x.id === selectedId); if (!d) return;
    Object.values(markers.current).forEach((m) => m.setStyle({ radius: 9, fillColor: '#17B8E8' }));
    const m = markers.current[d.clinic_id]; if (m) { m.setStyle({ radius: 14, fillColor: '#2F6BFF' }); m.openPopup(); map.current.panTo(m.getLatLng()); }
  }, [selectedId]);
  useEffect(() => { if (locate) navigator.geolocation?.getCurrentPosition((p) => { const ll = [p.coords.latitude, p.coords.longitude]; L.circleMarker(ll, { radius: 7, color: '#0B2545' }).addTo(map.current).bindPopup('You are here'); map.current.setView(ll, 12); }); }, [locate]);
  return <div ref={el} className={className} />;
}
