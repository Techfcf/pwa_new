import { useEffect, useRef } from 'react';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || 'AIzaSyDYMH6FgbM5lphawDk1vc_DNipWXX_ITOU';

export default function GoogleMap({ center, zoom = 10, markers = [], polygons = [], onMapLoad }) {
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const markersRef = useRef([]);
    const polygonsRef = useRef([]);

    useEffect(() => {
        if (!window.google) {
            const script = document.createElement('script');
            script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=geometry`;
            script.async = true;
            script.defer = true;
            script.onload = initializeMap;
            document.head.appendChild(script);
        } else {
            initializeMap();
        }

        function initializeMap() {
            if (!mapRef.current || !window.google) return;

            const map = new window.google.maps.Map(mapRef.current, {
                center: center || { lat: 23.5, lng: 78.5 },
                zoom: zoom,
                mapTypeId: 'roadmap',
                styles: [
                    {
                        featureType: 'poi',
                        elementType: 'labels',
                        stylers: [{ visibility: 'off' }],
                    },
                ],
            });

            mapInstanceRef.current = map;
            if (onMapLoad) onMapLoad(map);
        }

        return () => {
            markersRef.current.forEach((m) => m.setMap(null));
            polygonsRef.current.forEach((p) => p.setMap(null));
            markersRef.current = [];
            polygonsRef.current = [];
        };
    }, []);

    // Update center/zoom
    useEffect(() => {
        if (mapInstanceRef.current && center) {
            mapInstanceRef.current.setCenter(center);
            if (zoom) mapInstanceRef.current.setZoom(zoom);
        }
    }, [center, zoom]);

    // Update markers
    useEffect(() => {
        if (!mapInstanceRef.current || !window.google) return;
        markersRef.current.forEach((m) => m.setMap(null));
        markersRef.current = [];

        markers.forEach((markerData) => {
            const marker = new window.google.maps.Marker({
                position: markerData.position,
                map: mapInstanceRef.current,
                title: markerData.title || '',
                icon: markerData.icon || undefined,
            });

            if (markerData.infoWindow) {
                const infoWindow = new window.google.maps.InfoWindow({ content: markerData.infoWindow });
                marker.addListener('click', () => infoWindow.open(mapInstanceRef.current, marker));
            }

            markersRef.current.push(marker);
        });
    }, [markers]);

    // Update polygons/polylines
    useEffect(() => {
        if (!mapInstanceRef.current || !window.google) return;
        polygonsRef.current.forEach((obj) => obj.setMap(null));
        polygonsRef.current = [];

        const bounds = new window.google.maps.LatLngBounds();
        let hasGeometry = false;

        polygons.forEach((geomData) => {
            if (!geomData.paths || geomData.paths.length === 0) return;
            hasGeometry = true;

            const isMultiPolygon = Array.isArray(geomData.paths[0]) && Array.isArray(geomData.paths[0][0]);
            const isPolygon = Array.isArray(geomData.paths[0]) && !isMultiPolygon && geomData.paths.length >= 3;
            const isPolyline = Array.isArray(geomData.paths) && geomData.paths.length >= 2 && !isPolygon && !isMultiPolygon;
            const isPoint = !Array.isArray(geomData.paths[0]) && typeof geomData.paths.lat === 'number';

            let mapObject;
            if (isMultiPolygon || isPolygon) {
                mapObject = new window.google.maps.Polygon({
                    paths: geomData.paths,
                    strokeColor: geomData.strokeColor || '#2563eb',
                    strokeOpacity: geomData.strokeOpacity || 0.8,
                    strokeWeight: geomData.strokeWeight || 2,
                    fillColor: geomData.fillColor || '#3b82f6',
                    fillOpacity: geomData.fillOpacity || 0.3,
                    map: mapInstanceRef.current,
                });
            } else if (isPolyline) {
                mapObject = new window.google.maps.Polyline({
                    path: geomData.paths,
                    strokeColor: geomData.strokeColor || '#2563eb',
                    strokeOpacity: geomData.strokeOpacity || 0.8,
                    strokeWeight: geomData.strokeWeight || 3,
                    map: mapInstanceRef.current,
                });
            } else {
                const pos = isPoint ? geomData.paths : Array.isArray(geomData.paths) ? geomData.paths[0] : geomData.paths;
                mapObject = new window.google.maps.Marker({
                    position: pos,
                    map: mapInstanceRef.current,
                    icon: {
                        path: window.google.maps.SymbolPath.CIRCLE,
                        scale: 8,
                        fillColor: geomData.fillColor || '#2563eb',
                        fillOpacity: 0.8,
                        strokeWeight: 2,
                        strokeColor: '#ffffff',
                    },
                });
            }

            polygonsRef.current.push(mapObject);

            const extendBounds = (p) => { if (p && typeof p.lat === 'number') bounds.extend(p); };
            if (Array.isArray(geomData.paths)) {
                const flatten = (arr) => { arr.forEach((item) => { if (Array.isArray(item)) flatten(item); else extendBounds(item); }); };
                flatten(geomData.paths);
            } else {
                extendBounds(geomData.paths);
            }
        });

        if (hasGeometry) mapInstanceRef.current.fitBounds(bounds, { padding: 40 });
    }, [polygons]);

    return <div ref={mapRef} style={{ width: '100%', height: '100%' }} />;
}
