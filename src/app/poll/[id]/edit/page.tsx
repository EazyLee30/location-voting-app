"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import MapPicker from "@/components/MapPicker";
import { Loader2, Plus, Trash2, ArrowLeft, Calendar, Save } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { motion } from "framer-motion";
import useSWR from "swr";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const fetcher = (url: string) => axios.get(url).then((res) => res.data);

export default function EditPollPage({ params }: { params: Promise<{ id: string }> }) {
  // Need to unwrap params
  const [unwrappedParams, setUnwrappedParams] = useState<{ id: string } | null>(null);
  
  useEffect(() => {
      params.then(setUnwrappedParams);
  }, [params]);

  const router = useRouter();
  const searchParams = useSearchParams();
  const code = searchParams.get("code");
  
  const { data: poll, error } = useSWR(unwrappedParams ? `/api/polls/${unwrappedParams.id}` : null, fetcher);
  
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<any>(null);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  // Initialize form data when poll is loaded
  useEffect(() => {
      if (poll && !formData) {
          setFormData({
              title: poll.title,
              description: poll.description || "",
              radius: poll.radius,
              latitude: poll.latitude,
              longitude: poll.longitude,
              startTime: poll.startTime ? new Date(poll.startTime).toISOString().slice(0, 16) : "",
              endTime: poll.endTime ? new Date(poll.endTime).toISOString().slice(0, 16) : "",
          });
      }
  }, [poll, formData]);

  if (!code) {
      return (
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-4 sm:p-6">
              <h1 className="text-xl sm:text-2xl font-bold mb-2">无法访问</h1>
              <p className="text-sm sm:text-base text-gray-500 mb-4 px-4">缺少管理权限代码 (Creator Code)。请检查您的链接是否完整。</p>
              <Link href="/">
                  <Button className="w-full sm:w-auto">返回首页</Button>
              </Link>
          </div>
      );
  }

  if (error) return <div className="text-center p-4 sm:p-8 text-sm sm:text-base">加载失败，投票可能不存在</div>;
  if (!poll || !formData || !unwrappedParams) return <div className="flex justify-center p-10 sm:p-20"><Loader2 className="animate-spin w-6 h-6 sm:w-8 sm:h-8" /></div>;

  const handleLocationSelect = (loc: { lat: number; lng: number }) => {
    setFormData((prev: any) => ({ ...prev, latitude: loc.lat, longitude: loc.lng }));
  };

  const handleSubmit = () => {
    // 显示确认对话框
    setShowConfirmDialog(true);
  };

  const handleConfirmSubmit = async () => {
    try {
      setLoading(true);
      setShowConfirmDialog(false);
      await axios.put("/api/polls", {
          id: unwrappedParams.id,
          creatorCode: code,
          ...formData
      });
      toast.success("修改成功！");
      router.push(`/poll/${unwrappedParams.id}`);
    } catch (error) {
      toast.error("修改失败，请检查权限代码是否正确");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pb-20 max-w-2xl mx-auto px-4 sm:px-6">
      <div className="flex items-center gap-2 mb-4 sm:mb-6 pt-2">
        <Link href={`/poll/${unwrappedParams.id}`}>
           <Button variant="ghost" size="icon" className="rounded-full">
             <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" />
           </Button>
        </Link>
        <h1 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">修改投票</h1>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        <Card className="liquid-glass border-white/60">
            <CardContent className="pt-4 sm:pt-6 space-y-4 sm:space-y-6">
                {/* Title */}
                <div className="space-y-2">
                    <Label htmlFor="title" className="text-base font-semibold">标题</Label>
                    <Input
                        id="title"
                        className="bg-white/50 border-gray-200/50 focus:bg-white transition-all h-10 sm:h-12 text-base sm:text-lg"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    />
                </div>

                {/* Description */}
                <div className="space-y-2">
                    <Label htmlFor="desc" className="text-base font-semibold">描述</Label>
                    <Textarea
                        id="desc"
                        className="bg-white/50 border-gray-200/50 focus:bg-white transition-all min-h-[80px]"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                </div>

                {/* Time Limits */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label className="text-sm font-semibold flex items-center gap-1">
                            <Calendar size={14} /> 开始时间 (可选)
                        </Label>
                        <Input 
                            type="datetime-local" 
                            className="bg-white/50 text-sm sm:text-base"
                            value={formData.startTime}
                            onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label className="text-sm font-semibold flex items-center gap-1">
                            <Calendar size={14} /> 结束时间 (可选)
                        </Label>
                        <Input 
                            type="datetime-local" 
                            className="bg-white/50 text-sm sm:text-base"
                            value={formData.endTime}
                            onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                        />
                    </div>
                </div>
                
                <div className="text-xs sm:text-sm text-amber-600 bg-amber-50 p-3 sm:p-4 rounded-lg border border-amber-200">
                    注意：为了保证数据一致性，已发布的投票选项不可修改。仅可修改标题、描述、时间和范围。
                </div>

                {/* Radius */}
                <div className="pt-2 space-y-4">
                    <div className="flex justify-between items-center">
                        <Label className="text-base font-semibold">允许投票范围</Label>
                        <span className="font-mono font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded-md text-sm">
                            {formData.radius} 米
                        </span>
                    </div>
                    <Slider
                        min={100}
                        max={5000}
                        step={100}
                        value={[formData.radius]}
                        onValueChange={(vals) => setFormData({ ...formData, radius: vals[0] })}
                        className="py-2"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground px-1">
                        <span>100m</span>
                        <span>5km</span>
                    </div>
                </div>

                {/* Map */}
                <div className="space-y-2">
                    <Label className="text-base font-semibold">
                        设定中心位置 <span className="font-normal text-xs text-muted-foreground ml-1">(搜索或拖动标记)</span>
                    </Label>
                    <div className="rounded-xl overflow-hidden shadow-sm border border-gray-200">
                        <MapPicker
                            onLocationSelect={handleLocationSelect}
                            initialLocation={{ lat: formData.latitude, lng: formData.longitude }}
                        />
                    </div>
                </div>
            </CardContent>
        </Card>
      </motion.div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 backdrop-blur-md border-t border-gray-100 z-50 md:relative md:bg-transparent md:border-0 md:p-0 md:mt-8">
         <Button
            onClick={handleSubmit}
            disabled={loading || !formData.title}
            className="w-full max-w-2xl mx-auto h-12 text-base sm:text-lg font-bold shadow-xl shadow-blue-500/20"
         >
            <Save className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
            保存修改
         </Button>
      </div>

      {/* 保存确认对话框 */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent className="liquid-glass border-white/60 max-w-md mx-2 sm:mx-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">确认修改</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              您确定要保存对投票的修改吗？
            </DialogDescription>
          </DialogHeader>
          <div className="py-3 sm:py-4 px-1">
            <p className="text-xs sm:text-sm text-gray-500 text-center">
              修改后将立即生效，请确认所有信息无误。
            </p>
          </div>
          <DialogFooter className="flex-col-reverse sm:flex-row gap-2 sm:gap-3 pt-2 sm:pt-0">
            <Button 
              variant="outline" 
              onClick={() => setShowConfirmDialog(false)}
              disabled={loading}
              className="w-full sm:w-auto h-10 sm:h-9"
            >
              取消
            </Button>
            <Button 
              onClick={handleConfirmSubmit}
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto h-10 sm:h-9 text-sm sm:text-base"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  保存中...
                </>
              ) : (
                "确认保存"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

