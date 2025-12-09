"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface MapPickerProps {
  onLocationSelect: (location: { lat: number; lng: number }) => void;
  initialLocation?: { lat: number; lng: number };
}

export default function MapPicker({ onLocationSelect, initialLocation }: MapPickerProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const localSearchRef = useRef<any>(null);
  const initializedRef = useRef(false);
  // 使用 ref 存储初始位置，避免因为 initialLocation 对象变化导致重新初始化
  const initialLocationRef = useRef(initialLocation);
  
  // 只在 initialLocation 值真正改变时更新 ref（比较 lat 和 lng）
  useEffect(() => {
    if (initialLocation && (
      !initialLocationRef.current ||
      initialLocationRef.current.lat !== initialLocation.lat ||
      initialLocationRef.current.lng !== initialLocation.lng
    )) {
      initialLocationRef.current = initialLocation;
      // 如果地图已初始化，更新地图中心点和标记位置（但不重新初始化整个地图）
      if (initializedRef.current && mapInstanceRef.current && markerRef.current) {
        const BMap = (window as any).BMap;
        if (BMap) {
          const point = new BMap.Point(initialLocation.lng, initialLocation.lat);
          mapInstanceRef.current.centerAndZoom(point, 15);
          markerRef.current.setPosition(point);
        }
      }
    }
  }, [initialLocation?.lat, initialLocation?.lng]);

  useEffect(() => {
    // 如果已经初始化过，不再重新初始化
    if (initializedRef.current) {
      return;
    }

    // Get API key from environment variable (must be read inside component for client-side)
    const BAIDU_MAP_AK = process.env.NEXT_PUBLIC_BAIDU_MAP_AK || "";
    
    if (!BAIDU_MAP_AK || BAIDU_MAP_AK === "YOUR_BAIDU_AK_HERE") {
      const errorMsg = "百度地图 API Key 未配置！请在 .env 文件中设置 NEXT_PUBLIC_BAIDU_MAP_AK";
      console.error("❌", errorMsg);
      setError(errorMsg);
      setLoading(false);
      return;
    }

    if (!mapContainer.current) {
      console.error("❌ 地图容器未找到");
      return;
    }

    // Check if script is already loaded
    const existingScript = document.getElementById("baidu-map-script");
    if (existingScript && (window as any).BMap) {
      initMapInternal();
      return;
    }

    // Remove old script if exists but BMap not loaded
    if (existingScript) {
      existingScript.remove();
    }

    // Create unique callback name to avoid conflicts
    const callbackName = `initBaiduMap_${Date.now()}`;
    
    // Define global callback
    (window as any)[callbackName] = () => {
      setLoading(false);
      initMapInternal();
    };

    const script = document.createElement("script");
    script.id = "baidu-map-script";
    script.src = `https://api.map.baidu.com/api?v=3.0&ak=${BAIDU_MAP_AK}&callback=${callbackName}`;
    script.async = true;
    script.onerror = () => {
      const errorMsg = "百度地图脚本加载失败，请检查 API Key 是否正确或网络连接";
      console.error("❌", errorMsg);
      setError(errorMsg);
      setLoading(false);
    };
    
    document.head.appendChild(script);

    function initMapInternal() {
      if (!mapContainer.current || initializedRef.current) return;
      
      try {
        const BMap = (window as any).BMap;
        if (!BMap) {
          const errorMsg = "BMap 对象未找到，地图可能未正确加载";
          console.error("❌", errorMsg);
          setError(errorMsg);
          setLoading(false);
          return;
        }

        const loc = initialLocationRef.current || initialLocation;
        const point = loc
          ? new BMap.Point(loc.lng, loc.lat)
          : new BMap.Point(116.404, 39.915); 

        const map = new BMap.Map(mapContainer.current);
        mapInstanceRef.current = map;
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
             const status = local.getStatus();
             if (status === (window as any).BMAP_STATUS_SUCCESS) {
                const p = results.getPoi(0).point;
                map.centerAndZoom(p, 16);
                marker.setPosition(p);
                onLocationSelect({ lat: p.lat, lng: p.lng });
             } else {
                console.warn("搜索失败，状态码:", status);
                alert("未找到该地点，请尝试其他关键词");
             }
          }
        });
        localSearchRef.current = local;
        
        initializedRef.current = true;
        setError(null);
        setLoading(false);
      } catch (error: any) {
        const errorMsg = `地图初始化失败: ${error?.message || "未知错误"}`;
        console.error("❌", errorMsg, error);
        setError(errorMsg);
        setLoading(false);
      }
    }

    return () => {
      // Cleanup callback
      if ((window as any)[callbackName]) {
        delete (window as any)[callbackName];
      }
    };
  }, []); // 只在组件挂载时执行一次 


  const handleSearch = () => {
      if (!localSearchRef.current || !searchQuery) return;
      localSearchRef.current.search(searchQuery);
  };

  return (
    <div className="relative w-full h-[400px] rounded-lg overflow-hidden border group isolate bg-gray-50">
      {loading && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 z-50">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="animate-spin text-blue-500" />
            <span className="text-sm text-gray-500">加载百度地图...</span>
          </div>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-50 z-50 p-4">
          <div className="flex flex-col items-center gap-2 text-center max-w-md">
            <div className="text-red-600 font-semibold">⚠️ 地图加载失败</div>
            <div className="text-sm text-red-500">{error}</div>
            <div className="text-xs text-gray-500 mt-2">
              请检查：<br />
              1. .env 文件中是否配置了 NEXT_PUBLIC_BAIDU_MAP_AK<br />
              2. API Key 是否有效<br />
              3. 网络连接是否正常
            </div>
          </div>
        </div>
      )}
      
      {/* Search Bar Overlay */}
      {!error && (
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
      )}

      <div 
        ref={mapContainer} 
        className="w-full h-full relative z-0 min-h-[400px]"
        style={{ minHeight: '400px' }}
      />
    </div>
  );
}
