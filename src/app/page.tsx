import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, MapPin, Users, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// 强制动态渲染，确保每次请求都获取最新数据
export const dynamic = 'force-dynamic';
export const revalidate = 0;

async function getPolls() {
  const polls = await prisma.poll.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      _count: {
        select: { votes: true },
      },
    },
  });
  
  // 为每个投票计算参与人数（不同deviceHash的数量）
  const pollsWithParticipantCount = await Promise.all(
    polls.map(async (poll) => {
      const participantCountResult = await prisma.vote.groupBy({
        by: ['deviceHash'],
        where: {
          pollId: poll.id,
          deviceHash: { not: null }
        },
        _count: true
      });
      return {
        ...poll,
        participantCount: participantCountResult.length
      };
    })
  );
  
  return pollsWithParticipantCount;
}

export default async function Home() {
  const polls = await getPolls();

  return (
    <div className="space-y-6 sm:space-y-8 pb-10 px-4 sm:px-6">
      <div className="flex justify-between items-end gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-br from-gray-900 to-gray-500 bg-clip-text text-transparent">
              发现投票
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">探索附近的有趣话题</p>
        </div>
        <Link href="/create" className="flex-shrink-0">
          <Button className="rounded-full shadow-lg shadow-blue-500/20 px-4 sm:px-6 text-sm sm:text-base">
            <Plus className="mr-1 sm:mr-2 h-4 w-4" /> 
            <span className="hidden sm:inline">发起</span>
            <span className="sm:hidden">创建</span>
          </Button>
        </Link>
      </div>

      <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
        {polls.map((poll) => (
          <Link
            key={poll.id}
            href={`/poll/${poll.id}`}
            className="block group"
          >
            <Card className="liquid-glass border-white/60 hover:border-blue-200/50 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 h-full">
              <CardContent className="p-4 sm:p-5 flex flex-col h-full">
                <div className="flex-1">
                    <h2 className="text-base sm:text-lg font-bold text-gray-800 line-clamp-2 leading-tight group-hover:text-blue-600 transition-colors mb-2">
                    {poll.title}
                    </h2>
                    <p className="text-muted-foreground text-xs sm:text-sm line-clamp-2 mb-3 sm:mb-4 min-h-[2.5em]">
                    {poll.description || "暂无描述"}
                    </p>
                </div>

                <div className="flex items-center justify-between pt-3 sm:pt-4 border-t border-gray-100/50 flex-wrap gap-2">
                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <Badge variant="secondary" className="text-xs font-normal bg-blue-50 text-blue-700 hover:bg-blue-100 border-0">
                      <MapPin className="w-3 h-3 mr-1" />
                      {poll.radius}m
                    </Badge>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Users size={12} />
                      {(poll as any).participantCount || poll._count.votes}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
                    <Clock size={12} />
                    {formatDistanceToNow(new Date(poll.createdAt), { addSuffix: true, locale: zhCN })}
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
        
        {polls.length === 0 && (
          <div className="col-span-full py-20 text-center">
            <div className="bg-white w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm border border-gray-100">
              <MapPin className="text-gray-300 w-10 h-10" />
            </div>
            <h3 className="text-gray-900 font-medium mb-1 text-lg">暂无投票</h3>
            <p className="text-gray-500 text-sm">还没有人发起投票，来做第一个吧！</p>
          </div>
        )}
      </div>
    </div>
  );
}
