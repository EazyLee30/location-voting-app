import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { Plus, MapPin, Users, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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
  return polls;
}

export default async function Home() {
  const polls = await getPolls();

  return (
    <div className="space-y-8 pb-10">
      <div className="flex justify-between items-end px-1">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-br from-gray-900 to-gray-500 bg-clip-text text-transparent">
              发现投票
          </h1>
          <p className="text-sm text-gray-500 mt-1">探索附近的有趣话题</p>
        </div>
        <Link href="/create">
          <Button className="rounded-full shadow-lg shadow-blue-500/20 px-6">
            <Plus className="mr-2 h-4 w-4" /> 发起
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {polls.map((poll) => (
          <Link
            key={poll.id}
            href={`/poll/${poll.id}`}
            className="block group"
          >
            <Card className="liquid-glass border-white/60 hover:border-blue-200/50 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 h-full">
              <CardContent className="p-5 flex flex-col h-full">
                <div className="flex-1">
                    <h2 className="text-lg font-bold text-gray-800 line-clamp-2 leading-tight group-hover:text-blue-600 transition-colors mb-2">
                    {poll.title}
                    </h2>
                    <p className="text-muted-foreground text-sm line-clamp-2 mb-4 h-[2.5em]">
                    {poll.description || "暂无描述"}
                    </p>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-gray-100/50">
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className="text-xs font-normal bg-blue-50 text-blue-700 hover:bg-blue-100 border-0">
                      <MapPin className="w-3 h-3 mr-1" />
                      {poll.radius}m
                    </Badge>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Users size={12} />
                      {poll._count.votes}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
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
