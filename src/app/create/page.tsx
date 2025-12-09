"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import MapPicker from "@/components/MapPicker";
import { Loader2, Plus, Trash2, ArrowLeft, Copy, Check, Calendar } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function CreatePollPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [successData, setSuccessData] = useState<{ id: string, code: string } | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    radius: 500,
    options: ["", ""],
    allowMultiple: false, // 是否允许多选
    maxSelections: 2, // 多选模式下最多可选择的数量
    latitude: 39.915,
    longitude: 116.404,
    startTime: "",
    endTime: "",
  });

  const handleLocationSelect = (loc: { lat: number; lng: number }) => {
    setFormData((prev) => ({ ...prev, latitude: loc.lat, longitude: loc.lng }));
  };

  const handleOptionChange = (index: number, value: string) => {
    const newOptions = [...formData.options];
    newOptions[index] = value;
    setFormData((prev) => {
      // 如果启用多选，确保最大选择数不超过新的有效选项数量
      const validOptionsCount = newOptions.filter(o => o.trim()).length || 2;
      const maxAllowed = Math.max(validOptionsCount, 1);
      return { 
        ...prev, 
        options: newOptions,
        maxSelections: prev.allowMultiple 
          ? Math.min(prev.maxSelections || maxAllowed, maxAllowed)
          : prev.maxSelections
      };
    });
  };

  const addOption = () => {
    setFormData((prev) => {
      const newOptions = [...prev.options, ""];
      // 添加选项时，如果启用多选，确保最大选择数不超过新的有效选项数量
      const validOptionsCount = newOptions.filter(o => o.trim()).length || 2;
      const maxAllowed = Math.max(validOptionsCount, 1);
      const oldValidCount = prev.options.filter(o => o.trim()).length || 2;
      return { 
        ...prev, 
        options: newOptions,
        // 如果当前最大选择数等于旧选项数，自动更新到新选项数；否则保持但不超过新上限
        maxSelections: prev.allowMultiple 
          ? (prev.maxSelections === oldValidCount ? maxAllowed : Math.min(prev.maxSelections || maxAllowed, maxAllowed))
          : prev.maxSelections
      };
    });
  };

  const removeOption = (index: number) => {
    if (formData.options.length <= 2) return;
    const newOptions = formData.options.filter((_, i) => i !== index);
    setFormData((prev) => {
      // 如果启用多选，确保最大选择数不超过新的有效选项数量
      const validOptionsCount = newOptions.filter(o => o.trim()).length || 1;
      const maxAllowed = Math.max(validOptionsCount, 1);
      return { 
        ...prev, 
        options: newOptions,
        maxSelections: prev.allowMultiple 
          ? Math.min(prev.maxSelections || maxAllowed, maxAllowed)
          : prev.maxSelections
      };
    });
  };

  const handleSubmit = async () => {
    try {
      setLoading(true);
      const res = await axios.post("/api/polls", formData);
      setSuccessData({ id: res.data.id, code: res.data.creatorCode });
      toast.success("投票创建成功！");
    } catch (error) {
      toast.error("创建失败，请检查输入");
    } finally {
      setLoading(false);
    }
  };

  const copyLink = (type: 'vote' | 'edit') => {
    if (!successData) return;
    let url = "";
    if (type === 'vote') {
        url = `${window.location.origin}/poll/${successData.id}`;
    } else {
        url = `${window.location.origin}/poll/${successData.id}/edit?code=${successData.code}`;
    }
    navigator.clipboard.writeText(url);
    toast.success("链接已复制");
  };

  return (
    <div className="pb-20 max-w-2xl mx-auto px-4 sm:px-6">
      <div className="flex items-center gap-2 mb-6 pt-2">
        <Link href="/">
           <Button variant="ghost" size="icon" className="rounded-full">
             <ArrowLeft className="w-5 h-5" />
           </Button>
        </Link>
        <h1 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
            发起新投票
        </h1>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        <Card className="liquid-glass border-white/60">
            <CardContent className="pt-6 space-y-6">
                {/* Title */}
                <div className="space-y-2">
                    <Label htmlFor="title" className="text-base font-semibold">标题</Label>
                    <Input
                        id="title"
                        className="bg-white/50 border-gray-200/50 focus:bg-white transition-all h-12 text-lg"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        placeholder="例如：周五团建去哪里？"
                    />
                </div>

                {/* Description */}
                <div className="space-y-2">
                    <Label htmlFor="desc" className="text-base font-semibold">
                        描述 <span className="text-xs font-normal text-muted-foreground ml-1">(可选)</span>
                    </Label>
                    <Textarea
                        id="desc"
                        className="bg-white/50 border-gray-200/50 focus:bg-white transition-all min-h-[80px]"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        placeholder="补充更多细节..."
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

                {/* Multiple Choice Option */}
                <div className="space-y-4 p-4 bg-blue-50/50 rounded-lg border border-blue-100">
                    <div className="flex items-center space-x-2">
                        <Checkbox
                            id="allowMultiple"
                            checked={formData.allowMultiple}
                            onCheckedChange={(checked) => {
                                const newValue = checked === true;
                                const validOptionsCount = formData.options.filter(o => o.trim()).length || 2;
                                setFormData({ 
                                    ...formData, 
                                    allowMultiple: newValue,
                                    // 如果启用多选，默认最大选择数为选项数量
                                    maxSelections: newValue ? validOptionsCount : 2
                                });
                            }}
                        />
                        <Label 
                            htmlFor="allowMultiple" 
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                        >
                            允许多选
                        </Label>
                    </div>
                    
                    {/* 最大选择数设置 */}
                    {formData.allowMultiple && (() => {
                        const validOptionsCount = formData.options.filter(o => o.trim()).length || 2;
                        const maxAllowed = Math.max(validOptionsCount, 1);
                        const currentMax = Math.min(Math.max(1, formData.maxSelections || maxAllowed), maxAllowed);
                        
                        return (
                            <div className="space-y-3 pl-6 border-l-2 border-blue-200">
                                <div className="flex items-center justify-between">
                                    <Label className="text-sm font-medium">
                                        最多可选择数量
                                    </Label>
                                    <span className="text-xs text-gray-500">
                                        当前: <span className="font-semibold text-blue-600">{maxAllowed}</span> 个选项
                                    </span>
                                </div>
                                
                                {/* 滑块控制 */}
                                <div className="space-y-2">
                                    <Slider
                                        min={1}
                                        max={maxAllowed}
                                        step={1}
                                        value={[currentMax]}
                                        onValueChange={(vals) => {
                                            setFormData({ 
                                                ...formData, 
                                                maxSelections: vals[0]
                                            });
                                        }}
                                        className="py-2"
                                    />
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs text-muted-foreground">1 项</span>
                                        <span className="text-sm font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-md">
                                            {currentMax} 项
                                        </span>
                                        <span className="text-xs text-muted-foreground">{maxAllowed} 项</span>
                                    </div>
                                </div>
                                <p className="text-xs text-gray-400">
                                    用户最多可以选择 {currentMax} 个选项进行投票
                                </p>
                            </div>
                        );
                    })()}
                </div>

                {/* Options */}
                <div className="space-y-3">
                    <Label className="text-base font-semibold">投票选项</Label>
                    <div className="space-y-3">
                        {formData.options.map((opt, idx) => (
                        <motion.div 
                            key={idx} 
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="flex gap-2"
                        >
                            <Input
                                className="flex-1 bg-white/50 border-gray-200/50 focus:bg-white"
                                value={opt}
                                onChange={(e) => handleOptionChange(idx, e.target.value)}
                                placeholder={`选项 ${idx + 1}`}
                            />
                            {formData.options.length > 2 && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => removeOption(idx)} 
                                    className="text-muted-foreground hover:text-red-500 hover:bg-red-50"
                                >
                                    <Trash2 size={18} />
                                </Button>
                            )}
                        </motion.div>
                        ))}
                        <Button
                            variant="outline"
                            onClick={addOption}
                            className="w-full border-dashed border-2 bg-transparent hover:bg-blue-50 hover:border-blue-200 text-muted-foreground hover:text-blue-600 transition-all"
                        >
                            <Plus size={16} className="mr-2" /> 添加选项
                        </Button>
                    </div>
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
                            initialLocation={useMemo(() => ({ 
                              lat: formData.latitude, 
                              lng: formData.longitude 
                            }), [formData.latitude, formData.longitude])}
                        />
                    </div>
                </div>
            </CardContent>
        </Card>
      </motion.div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 backdrop-blur-md border-t border-gray-100 z-50 md:relative md:bg-transparent md:border-0 md:p-0 md:mt-8">
         <Button
            onClick={handleSubmit}
            disabled={loading || !formData.title || formData.options.some((o) => !o)}
            className="w-full max-w-2xl mx-auto h-12 text-lg font-bold shadow-xl shadow-blue-500/20"
         >
            {loading && <Loader2 className="animate-spin mr-2" />}
            发布投票
         </Button>
      </div>

      {/* Success Dialog */}
      <Dialog open={!!successData} onOpenChange={() => {}}>
        <DialogContent className="liquid-glass border-white/60 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-center text-xl">🎉 创建成功！</DialogTitle>
            <DialogDescription className="text-center">
              请妥善保存以下链接。
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 my-4">
              <div className="space-y-2">
                  <Label className="text-xs font-bold text-gray-500 uppercase">投票链接 (分享给他人)</Label>
                  <div className="flex items-center gap-2">
                    <Input readOnly value={successData ? `${window.location.origin}/poll/${successData.id}` : ""} className="bg-white/60 font-mono text-sm" />
                    <Button size="icon" variant="outline" onClick={() => copyLink('vote')}>
                        <Copy className="h-4 w-4" />
                    </Button>
                  </div>
              </div>

              <div className="space-y-2">
                  <Label className="text-xs font-bold text-red-500 uppercase flex items-center gap-1">
                     ⚠️ 管理链接 (仅自己可见，用于修改)
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input readOnly value={successData ? `${window.location.origin}/poll/${successData.id}/edit?code=${successData.code}` : ""} className="bg-red-50/50 border-red-100 font-mono text-sm" />
                    <Button size="icon" variant="outline" className="border-red-100 hover:bg-red-50 hover:text-red-600" onClick={() => copyLink('edit')}>
                        <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-gray-400">请务必保存此链接，关闭后无法找回。</p>
              </div>
          </div>

          <DialogFooter className="sm:justify-center gap-2">
            <Button type="button" variant="secondary" onClick={() => router.push(`/poll/${successData?.id}`)}>
              前往投票页
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
