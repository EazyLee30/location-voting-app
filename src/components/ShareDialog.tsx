"use client";

import { useState } from "react";
import { Share2, Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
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
import { toast } from "sonner";

interface ShareDialogProps {
  url?: string;
  trigger?: React.ReactNode;
}

export default function ShareDialog({ url, trigger }: ShareDialogProps) {
  const [open, setOpen] = useState(false);
  const shareUrl = url || (typeof window !== 'undefined' ? window.location.href : '');

  const copyLink = () => {
    if (shareUrl) {
      navigator.clipboard.writeText(shareUrl);
      toast.success("链接已复制到剪贴板");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm" className="gap-2 bg-white/50 backdrop-blur-sm border-blue-100 hover:bg-white/80">
            <Share2 className="w-4 h-4" /> 分享投票
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="liquid-glass border-white/60 max-w-md mx-4">
        <DialogHeader>
          <DialogTitle className="text-lg sm:text-xl">分享投票</DialogTitle>
          <DialogDescription className="text-sm">
            扫描二维码或复制链接分享给好友，只有在附近的特定位置才能参与投票。
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 mt-4">
          {/* 二维码显示 */}
          <div className="flex justify-center">
            <div className="bg-white p-3 sm:p-4 rounded-lg shadow-sm border border-gray-200">
              {shareUrl && (
                <QRCodeSVG 
                  value={shareUrl} 
                  size={180}
                  level="H"
                  includeMargin={true}
                  className="w-full h-auto max-w-[200px] sm:max-w-none"
                />
              )}
            </div>
          </div>
          {/* 链接输入框 */}
          <div className="flex items-end gap-2">
            <div className="grid flex-1 gap-2">
              <Label htmlFor="link" className="text-xs sm:text-sm">投票链接</Label>
              <Input
                id="link"
                value={shareUrl}
                readOnly
                className="bg-white/50 text-xs sm:text-sm"
                onClick={(e) => (e.target as HTMLInputElement).select()}
              />
            </div>
            <Button type="button" size="sm" className="px-3 h-10 sm:h-11 flex-shrink-0" onClick={copyLink}>
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-gray-500 text-center">
            提示：点击链接框可全选，或点击复制按钮复制链接
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

