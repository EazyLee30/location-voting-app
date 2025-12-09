"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import useSWR from "swr";
import axios from "axios";
import { motion } from "framer-motion";
import { Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface Option {
  id: string;
  text: string;
  _count: { votes: number };
}

interface Poll {
  id: string;
  title: string;
  endTime: string | null;
  options: Option[];
  participantCount?: number; // 参与人数（不同设备数）
}

const fetcher = (url: string) => axios.get(url).then((res) => res.data);

interface VoteResultsProps {
  pollId: string;
  shareUrl: string;
}

export default function VoteResults({ pollId, shareUrl }: VoteResultsProps) {
  const { data: poll } = useSWR<Poll>(`/api/polls/${pollId}`, fetcher, {
    refreshInterval: 1500, // 每1.5秒更新一次，更快显示最新数据
    revalidateOnFocus: true, // 窗口获得焦点时立即更新
    revalidateOnReconnect: true, // 网络重连时立即更新
  });

  const [timeRemaining, setTimeRemaining] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null>(null);

  // 计算倒计时
  useEffect(() => {
    if (!poll?.endTime) {
      setTimeRemaining(null);
      return;
    }

    const updateCountdown = () => {
      const now = new Date().getTime();
      const endTime = new Date(poll.endTime!).getTime();
      const distance = endTime - now;

      if (distance < 0) {
        setTimeRemaining({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      setTimeRemaining({
        days: Math.floor(distance / (1000 * 60 * 60 * 24)),
        hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((distance % (1000 * 60)) / 1000),
      });
    };

    // 立即执行一次
    updateCountdown();
    // 每秒更新
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [poll?.endTime]);

  if (!poll) {
    return <div className="text-center py-8">加载中...</div>;
  }

  const totalVotes = poll.options.reduce((sum, opt) => sum + opt._count.votes, 0);
  const maxVotes = Math.max(...poll.options.map(o => o._count.votes), 1);
  // 使用参与人数而不是总票数（多选时一个人可能投多票）
  const participantCount = poll.participantCount ?? (totalVotes > 0 ? totalVotes : 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 xl:gap-8">
      {/* 左侧：二维码和倒计时 */}
      <div className="lg:col-span-1 space-y-4 sm:space-y-6">
        {/* 二维码 */}
        <Card className="liquid-glass border-white/60 shadow-md">
          <CardContent className="p-4 sm:p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 text-center">扫描二维码分享</h3>
            <div className="flex justify-center">
              <div className="bg-white p-3 sm:p-4 rounded-lg shadow-sm border border-gray-200">
                <QRCodeSVG
                  value={shareUrl}
                  size={180}
                  level="H"
                  includeMargin={true}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 倒计时 */}
        {poll.endTime && timeRemaining && (
          <Card className="liquid-glass border-white/60 shadow-md">
            <CardContent className="p-4 sm:p-6">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-4 h-4 text-gray-600" />
                <h3 className="text-sm font-semibold text-gray-700">投票倒计时</h3>
              </div>
              <div className="text-xs text-gray-500 mb-3 text-center">
                (距离截止投票还剩)
              </div>
              <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
                <div className="flex items-baseline gap-1 sm:gap-2">
                  <span className="text-2xl sm:text-3xl lg:text-4xl font-bold text-blue-600 tabular-nums">
                    {String(timeRemaining.days).padStart(2, '0')}
                  </span>
                  <span className="text-sm sm:text-base text-gray-600">天</span>
                </div>
                <div className="flex items-baseline gap-1 sm:gap-2">
                  <span className="text-2xl sm:text-3xl lg:text-4xl font-bold text-blue-600 tabular-nums">
                    {String(timeRemaining.hours).padStart(2, '0')}
                  </span>
                  <span className="text-sm sm:text-base text-gray-600">小时</span>
                </div>
                <div className="flex items-baseline gap-1 sm:gap-2">
                  <span className="text-2xl sm:text-3xl lg:text-4xl font-bold text-blue-600 tabular-nums">
                    {String(timeRemaining.minutes).padStart(2, '0')}
                  </span>
                  <span className="text-sm sm:text-base text-gray-600">分钟</span>
                </div>
                <div className="flex items-baseline gap-1 sm:gap-2">
                  <span className="text-2xl sm:text-3xl lg:text-4xl font-bold text-blue-600 tabular-nums">
                    {String(timeRemaining.seconds).padStart(2, '0')}
                  </span>
                  <span className="text-sm sm:text-base text-gray-600">秒</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* 右侧：纵向柱状图 */}
      <div className="lg:col-span-2">
        <Card className="liquid-glass border-white/60 h-full shadow-md">
          <CardContent className="p-4 sm:p-6 xl:p-8">
            <h3 className="text-lg sm:text-xl font-semibold text-gray-800 mb-4 sm:mb-6">投票统计</h3>
            {totalVotes === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <p>暂无投票数据</p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* 纵向柱状图容器 */}
                <div className="relative">
                  {/* 图表区域：Y轴（左侧）+ 柱状图（中间）+ 选项标签（底部） */}
                  <div className="flex gap-3 sm:gap-4">
                    {/* Y轴（比例百分比）- 左侧 */}
                    <div className="flex flex-col justify-between h-[280px] sm:h-[350px] lg:h-[400px] xl:h-[450px] text-xs sm:text-sm text-gray-500 pt-1 pb-6 w-10 sm:w-12 lg:w-14">
                      <span className="text-right">100%</span>
                      <span className="text-right">75%</span>
                      <span className="text-right">50%</span>
                      <span className="text-right">25%</span>
                      <span className="text-right">0%</span>
                    </div>

                    {/* 柱状图区域 */}
                    <div className="flex-1 relative">
                      {/* 网格线（水平线） */}
                      <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                        <div className="border-t border-gray-200"></div>
                        <div className="border-t border-gray-200"></div>
                        <div className="border-t border-gray-200"></div>
                        <div className="border-t border-gray-200"></div>
                        <div className="border-t border-gray-200"></div>
                      </div>

                      {/* 选项和纵向柱状条 */}
                      <div className="flex items-end justify-around gap-2 sm:gap-3 lg:gap-4 xl:gap-6 h-[280px] sm:h-[350px] lg:h-[400px] xl:h-[450px] relative z-10 px-2">
                        {poll.options.map((option, idx) => {
                          const votes = option._count.votes;
                          const percent = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                          const barHeight = percent; // 百分比作为高度

                          return (
                            <motion.div
                              key={option.id}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.1 }}
                              className="flex flex-col items-center flex-1 h-full justify-end"
                            >
                              {/* 纵向柱状条（垂直向上） */}
                              <div className="relative w-full max-w-[60px] flex-1 flex flex-col justify-end">
                                <div className="relative bg-gray-100 rounded-t-lg overflow-hidden w-full h-full flex flex-col justify-end">
                                  <motion.div
                                    initial={{ height: 0 }}
                                    animate={{ height: `${barHeight}%` }}
                                    transition={{ duration: 1, delay: idx * 0.1, ease: "easeOut" }}
                                    className={`absolute bottom-0 left-0 right-0 rounded-t-lg ${
                                      idx === 0
                                        ? "bg-gradient-to-t from-blue-500 to-blue-400"
                                        : idx === 1
                                        ? "bg-gradient-to-t from-green-500 to-green-400"
                                        : idx === 2
                                        ? "bg-gradient-to-t from-purple-500 to-purple-400"
                                        : idx === 3
                                        ? "bg-gradient-to-t from-orange-500 to-orange-400"
                                        : "bg-gradient-to-t from-pink-500 to-pink-400"
                                    }`}
                                  >
                                    {/* 柱状条内的百分比标签 */}
                                    {barHeight > 15 && (
                                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white font-bold text-xs sm:text-sm drop-shadow-md">
                                        {percent}%
                                      </div>
                                    )}
                                  </motion.div>
                                  {/* 如果柱太短，在顶部显示百分比 */}
                                  {barHeight <= 15 && barHeight > 0 && (
                                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-bold text-gray-700 bg-white/90 px-1 rounded whitespace-nowrap">
                                      {percent}%
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* 选项名称（X轴标签） - 在柱状图下方 */}
                              <div className="mt-2 text-center w-full">
                                <div className="text-xs sm:text-sm font-medium text-gray-700 break-words px-1">
                                  {option.text}
                                </div>
                                <div className="text-xs text-gray-500 mt-1">
                                  {percent}% ({votes}票)
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 参与人数 */}
                <div className="pt-4 border-t border-gray-200 mt-6 text-center">
                  <p className="text-sm text-gray-600">
                    共有 <span className="font-bold text-blue-600">{participantCount}</span> 人参与投票
                  </p>
                  <p className="text-xs text-gray-400 mt-1">数据实时更新中...</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
