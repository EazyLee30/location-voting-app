"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface MapPickerProps {
  onLocationSelect: (location: { lat: number; lng: number }) => void;
  initialLocation?: { lat: number; lng: number };
}

const BAIDU_MAP_AK = process.env.NEXT_PUBLIC_BAIDU_MAP_AK || "YOUR_BAIDU_AK_HERE"; 

export default function MapPicker({ onLocationSelect, initialLocation }: MapPickerProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const localSearchRef = useRef<any>(null);

  useEffect(() => {
    // Check if script is already loaded
    const existingScript = document.getElementById("baidu-map-script");
    if (existingScript) {
      if ((window as any).BMap) {
        initMap();
      } else {
        existingScript.addEventListener("load", initMap);
      }
      return;
    }

    const script = document.createElement("script");
    script.id = "baidu-map-script";
    script.src = `https://api.map.baidu.com/api?v=3.0&ak=${BAIDU_MAP_AK}&callback=initMap`;
    script.async = true;
    
    // Define global callback
    (window as any).initMap = () => {
      setLoading(false);
      if (mapContainer.current) {
        const BMap = (window as any).BMap;
        const map = new BMap.Map(mapContainer.current);
        mapInstanceRef.current = map;

        const point = initialLocation
          ? new BMap.Point(initialLocation.lng, initialLocation.lat)
          : new BMap.Point(116.404, 39.915); 

        map.centerAndZoom(point, 15);
        map.enableScrollWheelZoom(true);

        const marker = new BMap.Marker(point);
        map.addOverlay(marker);
        markerRef.current = marker;
        marker.enableDragging();

        // Listen for drag end
        marker.addEventListener("dragend", () => {
          const p = marker.getPosition();
          onLocationSelect({ lat: p.lat, lng: p.lng });
        });

        // Listen for map click
        map.addEventListener("click", (e: any) => {
          const p = e.point; 
          marker.setPosition(new BMap.Point(p.lng, p.lat));
          onLocationSelect({ lat: p.lat, lng: p.lng });
        });

        // Init LocalSearch
        const local = new BMap.LocalSearch(map, {
          onSearchComplete: (results: any) => {
             if (local.getStatus() === (window as any).BMAP_STATUS_SUCCESS) {
                const p = results.getPoi(0).point;
                map.centerAndZoom(p, 16);
                marker.setPosition(p);
                onLocationSelect({ lat: p.lat, lng: p.lng });
             } else {
                alert("未找到该地点");
             }
          }
        });
        localSearchRef.current = local;
      }
    };

    document.head.appendChild(script);

    return () => {
      // Cleanup
    };
  }, []); 

  useEffect(() => {
    if (mapInstanceRef.current && initialLocation) {
       const BMap = (window as any).BMap;
       if (!BMap) return;
       // Only pan if drastically different (e.g. initial load or reset)
       // Implementation omitted to avoid fighting with drag events
    }
  }, [initialLocation]);

  function initMap() {
    setLoading(false);
  }

  const handleSearch = () => {
      if (!localSearchRef.current || !searchQuery) return;
      localSearchRef.current.search(searchQuery);
  };

  return (
    <div className="relative w-full h-[400px] rounded-lg overflow-hidden border group isolate">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 z-50">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="animate-spin text-blue-500" />
            <span className="text-sm text-gray-500">加载百度地图...</span>
          </div>
        </div>
      )}
      
      {/* Search Bar Overlay */}
      <div className="absolute top-2 left-2 right-2 z-50 flex gap-2">
          <Input 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索地点 (如: 北京大学)"
            className="bg-white/90 backdrop-blur shadow-md text-base"
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />
          <Button size="icon" onClick={handleSearch} className="bg-blue-600 hover:bg-blue-700 shadow-md">
            <Search className="w-4 h-4" />
          </Button>
      </div>

      <div ref={mapContainer} className="w-full h-full relative z-0" />
    </div>
  );
}
