"use client";

import { useEffect, useState } from "react";
import { getDistance } from "geolib";
import axios from "axios";
import { Loader2, MapPin, RefreshCw, Share2, Copy, Clock, AlertTriangle, PenLine } from "lucide-react";
import { wgs84ToBd09 } from "@/lib/utils";
import useSWR from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
// Dynamic import for FingerprintJS to avoid SSR issues
// import FingerprintJS from '@fingerprintjs/fingerprintjs'; 

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Option {
  id: string;
  text: string;
  _count: { votes: number };
}

interface Poll {
  id: string;
  title: string;
  description: string | null;
  latitude: number;
  longitude: number;
  radius: number;
  startTime: string | null;
  endTime: string | null;
  options: Option[];
}

const fetcher = (url: string) => axios.get(url).then((res) => res.data);

export default function VoteInterface({ initialPoll }: { initialPoll: Poll }) {
  const { data: poll, mutate } = useSWR<Poll>(`/api/polls/${initialPoll.id}`, fetcher, {
    fallbackData: initialPoll,
    refreshInterval: 3000, 
  });

  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [locLoading, setLocLoading] = useState(true);
  const [hasVoted, setHasVoted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [timeStatus, setTimeStatus] = useState<'not_started' | 'active' | 'ended'>('active');
  const [deviceHash, setDeviceHash] = useState<string>("");

  const safePoll = poll || initialPoll;
  const totalVotes = safePoll.options.reduce((acc, opt) => acc + opt._count.votes, 0);

  // Initialize FingerprintJS
  useEffect(() => {
    // Only import and load FingerprintJS on the client side
    const setFp = async () => {
      try {
          const FingerprintJS = (await import('@fingerprintjs/fingerprintjs')).default;
          const fp = await FingerprintJS.load();
          const { visitorId } = await fp.get();
          setDeviceHash(visitorId);
      } catch (e) {
          console.error("FingerprintJS load failed", e);
      }
    };
    setFp();
  }, []);

  // Time check
  useEffect(() => {
      const now = new Date();
      if (safePoll.startTime && new Date(safePoll.startTime) > now) {
          setTimeStatus('not_started');
      } else if (safePoll.endTime && new Date(safePoll.endTime) < now) {
          setTimeStatus('ended');
      } else {
          setTimeStatus('active');
      }
  }, [safePoll.startTime, safePoll.endTime]);

  const fetchLocation = () => {
    setLocLoading(true);
    setErrorMsg(null);

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          const bd09Loc = wgs84ToBd09(latitude, longitude);
          setUserLoc(bd09Loc);
          
          const dist = getDistance(
            { latitude: bd09Loc.lat, longitude: bd09Loc.lng },
            { latitude: safePoll.latitude, longitude: safePoll.longitude }
          );
          setDistance(dist);
          setLocLoading(false);
        },
        (error) => {
          console.error("Error getting location", error);
          setLocLoading(false);
          let msg = "无法获取位置信息";
          if (error.code === 1) msg = "请允许浏览器/APP访问您的位置信息";
          else if (error.code === 2) msg = "GPS 信号弱，请到开阔地带重试";
          else if (error.code === 3) msg = "定位超时，请刷新重试";
          setErrorMsg(msg);
          toast.error(msg);
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    } else {
      setLocLoading(false);
      setErrorMsg("您的设备不支持地理位置功能");
    }
  };

  useEffect(() => {
    fetchLocation();
    const votedPolls = JSON.parse(localStorage.getItem("votedPolls") || "[]");
    if (votedPolls.includes(safePoll.id)) {
      setHasVoted(true);
    }
  }, [safePoll.id]);

  const handleVote = async (optionId: string) => {
    if (timeStatus !== 'active') {
        toast.error(timeStatus === 'not_started' ? "投票尚未开始" : "投票已结束");
        return;
    }
    if (!userLoc) {
        fetchLocation();
        return;
    }
    try {
      setLoading(true);
      await axios.post("/api/vote", {
        pollId: safePoll.id,
        optionId,
        userLat: userLoc.lat,
        userLng: userLoc.lng,
        deviceHash: deviceHash // Send device fingerprint
      });
      
      const votedPolls = JSON.parse(localStorage.getItem("votedPolls") || "[]");
      localStorage.setItem("votedPolls", JSON.stringify([...votedPolls, safePoll.id]));
      
      setHasVoted(true);
      toast.success("投票成功！");
      mutate(); 
    } catch (error: any) {
      const msg = error.response?.data?.error || "投票失败，请稍后重试";
      toast.error(msg);
      if (msg.includes("已经投过票")) {
          setHasVoted(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const copyLink = () => {
    const url = window.location.href;
    navigator.clipboard.writeText(url);
    toast.success("链接已复制到剪贴板");
  };

  const isAllowed = distance !== null && distance <= safePoll.radius;
  const maxVotes = Math.max(...safePoll.options.map(o => o._count.votes));

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      {/* Time Status Banner */}
      {timeStatus !== 'active' && (
          <div className={`p-3 rounded-lg flex items-center gap-2 text-sm font-medium ${
              timeStatus === 'not_started' ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-500"
          }`}>
              <Clock size={16} />
              {timeStatus === 'not_started' 
                ? `投票将于 ${format(new Date(safePoll.startTime!), "MM月dd日 HH:mm", { locale: zhCN })} 开始`
                : "投票已结束"
              }
          </div>
      )}

      {/* Location Status Card */}
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`liquid-glass rounded-xl p-4 flex items-center gap-4 transition-colors ${
             !isAllowed && !locLoading ? "border-red-200 bg-red-50/50" : ""
        }`}
      >
        <div className={`p-2 rounded-full ${
             locLoading ? "bg-gray-100 animate-pulse" :
             isAllowed ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600"
        }`}>
          <MapPin className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <div className="flex justify-between items-center">
             <h3 className="font-semibold text-sm">
                {locLoading ? "正在定位..." : 
                 isAllowed ? "您在投票范围内" : "超出投票范围"}
             </h3>
             {!locLoading && userLoc && (
                 <Badge variant={isAllowed ? "default" : "destructive"} className="text-xs">
                    {distance}m / {safePoll.radius}m
                 </Badge>
             )}
          </div>
          {errorMsg && <p className="text-xs text-red-500 mt-1">{errorMsg}</p>}
          {!locLoading && !isAllowed && (
              <Button variant="link" size="sm" className="h-auto p-0 text-xs text-red-500 mt-1" onClick={fetchLocation}>
                  <RefreshCw className="w-3 h-3 mr-1" /> 刷新定位
              </Button>
          )}
        </div>
      </motion.div>

      {/* Share Button */}
      <div className="flex justify-end">
        <Dialog open={isShareOpen} onOpenChange={setIsShareOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="gap-2 bg-white/50 backdrop-blur-sm border-blue-100 hover:bg-white/80">
              <Share2 className="w-4 h-4" /> 分享投票
            </Button>
          </DialogTrigger>
          <DialogContent className="liquid-glass border-white/60">
            <DialogHeader>
              <DialogTitle>分享投票</DialogTitle>
              <DialogDescription>
                将链接发送给好友，只有在附近的特定位置才能参与投票。
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center space-x-2 mt-4">
              <div className="grid flex-1 gap-2">
                <Label htmlFor="link" className="sr-only"> Link </Label>
                <Input
                  id="link"
                  defaultValue={typeof window !== 'undefined' ? window.location.href : ""}
                  readOnly
                  className="bg-white/50"
                />
              </div>
              <Button type="submit" size="sm" className="px-3" onClick={copyLink}>
                <span className="sr-only">Copy</span>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Vote Prompt */}
      {!hasVoted && timeStatus === 'active' && (
          <div className="text-center py-4">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  请投出您宝贵的一票
              </h2>
              <p className="text-gray-500 text-sm mt-1">点击下方选项即可直接投票</p>
          </div>
      )}

      {/* Options List */}
      <div className="space-y-4">
        <AnimatePresence>
          {safePoll.options.map((option, idx) => {
            const percent = totalVotes > 0 ? Math.round((option._count.votes / totalVotes) * 100) : 0;
            return (
              <motion.div
                key={option.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
              >
                <button
                  onClick={() => handleVote(option.id)}
                  disabled={!isAllowed || loading || hasVoted || locLoading || timeStatus !== 'active'}
                  className={`w-full relative group overflow-hidden rounded-xl border transition-all duration-300
                    ${hasVoted 
                        ? "border-blue-100 bg-white/40 cursor-default" 
                        : "border-white/60 bg-white/60 hover:bg-white hover:shadow-lg hover:shadow-blue-500/10 hover:border-blue-200 active:scale-[0.98]"
                    }
                  `}
                >
                    <div className="p-4 relative z-10 flex justify-between items-center">
                        <span className="font-medium text-gray-800">{option.text}</span>
                        {loading && <Loader2 className="w-4 h-4 animate-spin text-gray-400" />}
                    </div>
                    
                    {/* Bar Chart Background */}
                    {(hasVoted || (timeStatus === 'ended' && totalVotes > 0)) && (
                        <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${percent}%` }}
                            transition={{ duration: 1.2, ease: "easeOut" }}
                            className={`absolute top-0 left-0 bottom-0 bg-blue-100/60 -z-0 transition-all ${
                                option._count.votes === maxVotes && totalVotes > 0 ? "bg-blue-200/80" : ""
                            }`}
                        />
                    )}

                    {/* Stats */}
                    {(hasVoted || (timeStatus === 'ended')) && (
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2 text-sm z-20">
                            <span className="font-bold text-blue-600">{percent}%</span>
                            <span className="text-gray-400 text-xs w-12 text-right">({option._count.votes}票)</span>
                        </div>
                    )}
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      
      {/* Total Votes Footer */}
      {(hasVoted || timeStatus === 'ended') && (
        <motion.div 
           initial={{ opacity: 0 }}
           animate={{ opacity: 1 }}
           className="text-center text-sm text-gray-400 pt-4"
        >
          <p>已有 {totalVotes} 人参与投票</p>
          <p className="text-xs mt-1">数据实时更新中...</p>
        </motion.div>
      )}
    </div>
  );
}
