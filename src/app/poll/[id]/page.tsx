import { prisma } from "@/lib/prisma";
import VoteInterface from "@/components/VoteInterface";
import ShareDialog from "@/components/ShareDialog";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function PollPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  const poll = await prisma.poll.findUnique({
    where: { id },
    include: {
      options: {
        include: {
          _count: {
            select: { votes: true },
          },
        },
        orderBy: {
          createdAt: 'asc' // 按创建时间排序，保持选项顺序一致
        },
      },
    },
  });

  if (!poll) {
    notFound();
  }

  return (
    <div className="pb-10 px-4 sm:px-6">
      <div className="flex justify-between items-center mb-4 sm:mb-6 pt-2">
        <Link href="/" className="p-2 -ml-2 text-gray-500 hover:text-black rounded-full hover:bg-gray-100 transition-colors">
          <ArrowLeft size={20} className="sm:w-6 sm:h-6" />
        </Link>
        <ShareDialog 
          url={`https://vote.shxfx.top/poll/${poll.id}`}
          trigger={
            <button className="p-2 text-gray-500 hover:text-black rounded-full hover:bg-gray-100 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5" r="3"></circle>
                <circle cx="6" cy="12" r="3"></circle>
                <circle cx="18" cy="19" r="3"></circle>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
              </svg>
            </button>
          }
        />
      </div>

      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-100 shadow-sm mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold mb-2 sm:mb-3 text-gray-900 leading-snug">{poll.title}</h1>
        {poll.description && (
          <p className="text-gray-600 leading-relaxed text-sm sm:text-base">{poll.description}</p>
        )}
        <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-gray-100 flex flex-wrap gap-3 sm:gap-4 text-xs text-gray-400">
            <span>📅 {new Date(poll.createdAt).toLocaleDateString()}</span>
            <span>📍 半径 {poll.radius}m</span>
            {poll.allowMultiple && (
              <span className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded">多选</span>
            )}
        </div>
      </div>

      <VoteInterface initialPoll={{
        ...poll,
        allowMultiple: poll.allowMultiple ?? false,
        maxSelections: poll.maxSelections ?? null,
        startTime: poll.startTime?.toISOString() ?? null,
        endTime: poll.endTime?.toISOString() ?? null,
      }} />
    </div>
  );
}
