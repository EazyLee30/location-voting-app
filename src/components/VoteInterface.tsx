"use client";

import { useEffect, useState } from "react";
import { getDistance } from "geolib";
import axios from "axios";
import { Loader2, MapPin, RefreshCw, Share2, Clock, AlertTriangle, PenLine, CheckCircle2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { wgs84ToBd09 } from "@/lib/utils";
import useSWR from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import ShareDialog from "@/components/ShareDialog";
import { useRouter } from "next/navigation";
// Dynamic import for FingerprintJS to avoid SSR issues
// import FingerprintJS from '@fingerprintjs/fingerprintjs'; 

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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
  allowMultiple: boolean;
  maxSelections: number | null;
  startTime: string | null;
  endTime: string | null;
  options: Option[];
  participantCount?: number; // 参与人数（不同设备数）
}

const fetcher = (url: string) => axios.get(url).then((res) => res.data);

interface PollWithUserVotes extends Poll {
  userVotedOptionIds?: string[];
}

export default function VoteInterface({ initialPoll }: { initialPoll: Poll }) {
  const router = useRouter();
  
  // 获取设备指纹用于查询用户已投票选项
  const [deviceHash, setDeviceHash] = useState<string>("");
  
  // 构建带设备指纹的请求头
  const fetcherWithDevice = async (url: string) => {
    const headers: HeadersInit = {};
    if (deviceHash) {
      headers['x-device-hash'] = deviceHash;
    }
    return axios.get(url, { headers }).then((res) => res.data);
  };
  
  const { data: poll, mutate } = useSWR<PollWithUserVotes>(
    deviceHash ? `/api/polls/${initialPoll.id}` : null,
    fetcherWithDevice,
    {
      fallbackData: { ...initialPoll, userVotedOptionIds: [] },
      refreshInterval: 2000, // 缩短刷新间隔到2秒以更快显示
      revalidateOnFocus: true, // 窗口获得焦点时重新验证
    }
  );

  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [locLoading, setLocLoading] = useState(true);
  const [hasVoted, setHasVoted] = useState(false);
  const [votedOptionIds, setVotedOptionIds] = useState<string[]>([]); // 记录用户投的选项（支持多选）
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]); // 多选模式下临时选择的选项
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [timeStatus, setTimeStatus] = useState<'not_started' | 'active' | 'ended'>('active');
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [pendingOptionIds, setPendingOptionIds] = useState<string[]>([]);

  const safePoll = poll || initialPoll;
  const totalVotes = safePoll.options.reduce((acc, opt) => acc + opt._count.votes, 0);
  // 使用参与人数而不是总票数（多选时一个人可能投多票）
  const participantCount = safePoll.participantCount ?? (totalVotes > 0 ? totalVotes : 0);

  // Initialize FingerprintJS with enhanced configuration
  useEffect(() => {
    // Only import and load FingerprintJS on the client side
    const setFp = async () => {
      try {
          const FingerprintJS = (await import('@fingerprintjs/fingerprintjs')).default;
          const fp = await FingerprintJS.load();
          const result = await fp.get();
          const { visitorId } = result;
          
          // 组合多个稳定的设备特征来生成跨浏览器设备标识
          // 使用在不同浏览器中通常相同的特征：
          // - 屏幕分辨率、颜色深度
          // - 时区
          // - 语言
          // - 硬件并发数
          // - 最大触摸点数
          // - FingerprintJS visitorId (虽然不同浏览器可能不同，但保留作为参考)
          const deviceFingerprint = {
            screen: `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            language: navigator.language,
            platform: navigator.platform,
            hardwareConcurrency: navigator.hardwareConcurrency || 0,
            maxTouchPoints: navigator.maxTouchPoints || 0,
            visitorId, // 保留作为额外参考
          };
          
          // 生成组合哈希（优先使用稳定的跨浏览器特征）
          const fingerprintString = JSON.stringify(deviceFingerprint);
          const combinedHash = btoa(fingerprintString)
            .replace(/[^a-zA-Z0-9]/g, '')
            .substring(0, 64);
          
          setDeviceHash(combinedHash);
          
          // 同时保存到 localStorage 作为辅助检查
          if (typeof window !== 'undefined') {
            const storedHashes = JSON.parse(localStorage.getItem('deviceHashes') || '{}');
            storedHashes[safePoll.id] = combinedHash;
            localStorage.setItem('deviceHashes', JSON.stringify(storedHashes));
          }
      } catch (e) {
          console.error("FingerprintJS load failed", e);
          // 降级方案：使用基本设备信息组合（跨浏览器稳定特征）
          if (typeof window !== 'undefined') {
            const fallbackFingerprint = {
              screen: `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              language: navigator.language,
              platform: navigator.platform,
              hardwareConcurrency: navigator.hardwareConcurrency || 0,
              maxTouchPoints: navigator.maxTouchPoints || 0,
            };
            const fallbackHash = btoa(JSON.stringify(fallbackFingerprint))
              .replace(/[^a-zA-Z0-9]/g, '')
              .substring(0, 64);
            setDeviceHash(fallbackHash);
          }
      }
    };
    setFp();
  }, [safePoll.id]);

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

  // 同步用户已投票选项（从API或localStorage）
  useEffect(() => {
    if (poll?.userVotedOptionIds && poll.userVotedOptionIds.length > 0) {
      setHasVoted(true);
      setVotedOptionIds(poll.userVotedOptionIds);
    } else {
      // 降级到localStorage检查
      const votedPolls = JSON.parse(localStorage.getItem("votedPolls") || "{}");
      if (votedPolls[safePoll.id]) {
        setHasVoted(true);
        const votedIds = Array.isArray(votedPolls[safePoll.id]) 
          ? votedPolls[safePoll.id] 
          : [votedPolls[safePoll.id]];
        setVotedOptionIds(votedIds);
      }
    }
  }, [poll?.userVotedOptionIds, safePoll.id]);

  useEffect(() => {
    fetchLocation();
  }, []);

  // 处理选项点击（单选模式）
  const handleVoteClick = (optionId: string) => {
    if (timeStatus !== 'active') {
        toast.error(timeStatus === 'not_started' ? "投票尚未开始" : "投票已结束");
        return;
    }
    if (!userLoc) {
        fetchLocation();
        return;
    }
    
    // 如果是多选模式，切换选择状态
    if (safePoll.allowMultiple) {
      setSelectedOptions(prev => {
        const isCurrentlySelected = prev.includes(optionId);
        
        // 如果已选中，取消选择
        if (isCurrentlySelected) {
          return prev.filter(id => id !== optionId);
        }
        
        // 如果未选中，检查是否超过最大选择数
        const maxSelections = safePoll.maxSelections || safePoll.options.length;
        if (prev.length >= maxSelections) {
          toast.error(`最多只能选择 ${maxSelections} 个选项`);
          return prev;
        }
        
        // 添加选择
        return [...prev, optionId];
      });
      return;
    }
    
    // 单选模式：显示确认对话框
    setPendingOptionIds([optionId]);
    setConfirmDialogOpen(true);
  };

  // 多选模式：提交投票
  const handleSubmitMultipleVotes = () => {
    if (selectedOptions.length === 0) {
      toast.error("请至少选择一个选项");
      return;
    }
    setPendingOptionIds([...selectedOptions]);
    setConfirmDialogOpen(true);
  };

  const handleConfirmVote = async () => {
    if (pendingOptionIds.length === 0 || !userLoc || !deviceHash) {
      setConfirmDialogOpen(false);
      return;
    }

    try {
      setLoading(true);
      setConfirmDialogOpen(false);
      
      // 统一发送包含所有选项的请求（API 会处理单选和多选）
      await axios.post("/api/vote", {
        pollId: safePoll.id,
        optionIds: pendingOptionIds, // 发送选项ID数组
        userLat: userLoc.lat,
        userLng: userLoc.lng,
        deviceHash: deviceHash
      });
      
      // 保存投票记录
      const votedPolls = JSON.parse(localStorage.getItem("votedPolls") || "{}");
      votedPolls[safePoll.id] = safePoll.allowMultiple ? pendingOptionIds : pendingOptionIds[0];
      localStorage.setItem("votedPolls", JSON.stringify(votedPolls));
      
      setHasVoted(true);
      setVotedOptionIds([...pendingOptionIds]);
      setSelectedOptions([]);
      toast.success(safePoll.allowMultiple ? `成功投票 ${pendingOptionIds.length} 个选项！` : "投票成功！");
      mutate();
      
      // 跳转到详情页面
      setTimeout(() => {
        router.push(`/poll/${safePoll.id}/results`);
      }, 1000);
    } catch (error: any) {
      const msg = error.response?.data?.error || "投票失败，请稍后重试";
      toast.error(msg);
      if (msg.includes("已经投过票")) {
          setHasVoted(true);
          const votedPolls = JSON.parse(localStorage.getItem("votedPolls") || "{}");
          if (votedPolls[safePoll.id]) {
            const votedIds = Array.isArray(votedPolls[safePoll.id]) 
              ? votedPolls[safePoll.id] 
              : [votedPolls[safePoll.id]];
            setVotedOptionIds(votedIds);
          }
      }
    } finally {
      setLoading(false);
      setPendingOptionIds([]);
    }
  };

  const getShareUrl = () => {
    if (typeof window !== 'undefined') {
      return window.location.href;
    }
    return '';
  };

  const isAllowed = distance !== null && distance <= safePoll.radius;
  const maxVotes = Math.max(...safePoll.options.map(o => o._count.votes));

  return (
    <div className="space-y-4 sm:space-y-6 max-w-xl mx-auto px-4 sm:px-6">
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
        <ShareDialog url={getShareUrl()} />
      </div>

      {/* Vote Prompt */}
      {!hasVoted && timeStatus === 'active' && (
          <div className="text-center py-4 px-2">
              <h2 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  请投出您宝贵的一票
              </h2>
              <p className="text-gray-500 text-sm mt-1">
                {safePoll.allowMultiple 
                  ? `可选择${safePoll.maxSelections ? `最多 ${safePoll.maxSelections} 个` : '一个或多个'}选项` 
                  : "点击下方选项即可直接投票"}
              </p>
          </div>
      )}

      {/* Options List */}
      <div className="space-y-3 sm:space-y-4">
        <AnimatePresence>
          {safePoll.options.map((option, idx) => {
            const percent = totalVotes > 0 ? Math.round((option._count.votes / totalVotes) * 100) : 0;
            const isVoted = votedOptionIds.includes(option.id);
            const isSelected = selectedOptions.includes(option.id);
            const isClickable = !hasVoted && timeStatus === 'active' && isAllowed && !locLoading;
            
            return (
              <motion.div
                key={option.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <button
                  onClick={() => handleVoteClick(option.id)}
                  disabled={!isAllowed || loading || hasVoted || locLoading || timeStatus !== 'active'}
                  className={`w-full relative group overflow-hidden rounded-xl border transition-all duration-300 px-3 sm:px-4 py-3 sm:py-4
                    ${hasVoted 
                        ? isVoted
                          ? "border-blue-500 bg-blue-50 shadow-lg shadow-blue-500/20 ring-2 ring-blue-300 cursor-default"
                          : "border-gray-200 bg-white/40 cursor-default opacity-60"
                        : safePoll.allowMultiple && isSelected
                          ? "border-blue-400 bg-blue-50/80 hover:bg-blue-100 shadow-md shadow-blue-500/10"
                          : "border-white/60 bg-white/60 hover:bg-white hover:shadow-lg hover:shadow-blue-500/10 hover:border-blue-200 active:scale-[0.98]"
                    }
                    ${!isClickable ? "opacity-60 cursor-not-allowed" : ""}
                  `}
                >
                    <div className="relative z-10 flex items-start gap-3">
                        {/* 多选模式显示复选框 */}
                        {safePoll.allowMultiple && !hasVoted && (
                          <div className="pt-0.5">
                            <Checkbox
                              checked={isSelected}
                              disabled={!isClickable}
                              className="pointer-events-none"
                            />
                          </div>
                        )}
                        
                        {/* 已投票标识 */}
                        {isVoted && !safePoll.allowMultiple && (
                          <CheckCircle2 className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                        )}
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 flex-1">
                              <span className={`font-medium text-left break-words ${
                                isVoted 
                                  ? "text-blue-700 font-bold" 
                                  : isSelected
                                    ? "text-blue-700"
                                    : "text-gray-800"
                              }`}>
                                {option.text}
                              </span>
                              {/* 显示"你选择的"标记 */}
                              {isVoted && (
                                <Badge className="bg-blue-500 text-white text-xs px-2 py-0.5 flex-shrink-0">
                                  你选择的
                                </Badge>
                              )}
                            </div>
                            {loading && pendingOptionIds.includes(option.id) && (
                              <Loader2 className="w-4 h-4 animate-spin text-blue-500 flex-shrink-0 mt-0.5" />
                            )}
                          </div>
                          
                          {/* 移动端显示统计信息 */}
                          {(hasVoted || (timeStatus === 'ended')) && (
                            <div className="flex items-center gap-2 mt-2 sm:hidden">
                              <span className={`font-bold text-sm ${
                                isVoted ? "text-blue-700" : "text-blue-600"
                              }`}>
                                {percent}%
                              </span>
                              <span className="text-gray-400 text-xs">({option._count.votes}票)</span>
                            </div>
                          )}
                        </div>

                        {/* 桌面端显示统计信息 */}
                        {(hasVoted || (timeStatus === 'ended')) && (
                          <div className="hidden sm:flex items-center gap-2 text-sm flex-shrink-0">
                            <span className={`font-bold ${
                              isVoted ? "text-blue-700" : "text-blue-600"
                            }`}>
                              {percent}%
                            </span>
                            <span className="text-gray-400 text-xs w-12 text-right">({option._count.votes}票)</span>
                          </div>
                        )}
                    </div>
                    
                    {/* Bar Chart Background */}
                    {(hasVoted || (timeStatus === 'ended' && totalVotes > 0)) && (
                        <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${percent}%` }}
                            transition={{ duration: 1.2, ease: "easeOut" }}
                            className={`absolute bottom-0 left-0 h-full -z-0 transition-all ${
                                isVoted 
                                  ? "bg-blue-400/80" 
                                  : option._count.votes === maxVotes && totalVotes > 0 
                                    ? "bg-blue-200/60" 
                                    : "bg-blue-100/40"
                            }`}
                        />
                    )}
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
        
        {/* 多选模式提交按钮 */}
        {safePoll.allowMultiple && !hasVoted && timeStatus === 'active' && selectedOptions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="pt-2"
          >
            <Button
              onClick={handleSubmitMultipleVotes}
              disabled={loading || !isAllowed || locLoading}
              className="w-full h-12 text-base font-bold shadow-xl shadow-blue-500/20"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  投票中...
                </>
              ) : (
                `确认投票 (已选择 ${selectedOptions.length}${safePoll.maxSelections ? `/${safePoll.maxSelections}` : ''} 项)`
              )}
            </Button>
            {safePoll.maxSelections && (
              <p className="text-xs text-gray-500 text-center mt-2">
                最多可选 {safePoll.maxSelections} 项
              </p>
            )}
          </motion.div>
        )}
      </div>
      
      {/* 查看投票详情按钮 - 始终显示 */}
      <div className="text-center pt-4">
        <Button
          onClick={() => router.push(`/poll/${safePoll.id}/results`)}
          className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto"
          size="lg"
        >
          查看投票详情
        </Button>
        {participantCount > 0 && (
          <p className="text-xs text-gray-500 mt-2">
            已有 {participantCount} 人参与投票
          </p>
        )}
      </div>

      {/* 投票确认对话框 */}
      <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
        <DialogContent className="liquid-glass border-white/60 max-w-md mx-4">
          <DialogHeader>
            <DialogTitle>确认投票</DialogTitle>
            <DialogDescription>
              {safePoll.allowMultiple 
                ? `您确定要投票给以下 ${pendingOptionIds.length} 个选项吗？`
                : "您确定要投票给以下选项吗？"}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 max-h-[60vh] overflow-y-auto">
            {pendingOptionIds.length > 0 ? (
              <div className="space-y-2">
                {pendingOptionIds.map(optionId => {
                  const option = safePoll.options.find(opt => opt.id === optionId);
                  return option ? (
                    <div key={optionId} className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                      <p className="font-semibold text-blue-900 text-sm">
                        {option.text}
                      </p>
                    </div>
                  ) : null;
                })}
              </div>
            ) : (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="font-semibold text-blue-900">
                  {safePoll.options.find(opt => opt.id === pendingOptionIds[0])?.text || ""}
                </p>
              </div>
            )}
            <p className="text-sm text-gray-500 mt-3">
              投票后将无法修改，请谨慎选择。
            </p>
          </div>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setConfirmDialogOpen(false);
                setPendingOptionIds([]);
              }}
              disabled={loading}
              className="w-full sm:w-auto"
            >
              取消
            </Button>
            <Button 
              onClick={handleConfirmVote}
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  投票中...
                </>
              ) : (
                "确认投票"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
