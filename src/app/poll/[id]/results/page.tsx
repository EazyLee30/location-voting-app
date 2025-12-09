import { prisma } from "@/lib/prisma";
import VoteResults from "@/components/VoteResults";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function PollResultsPage({ params }: { params: Promise<{ id: string }> }) {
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
      },
    },
  });

  if (!poll) {
    notFound();
  }

  const shareUrl = `https://vote.shxfx.top/poll/${poll.id}`;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 pb-10">
      <div className="max-w-7xl xl:max-w-[90rem] mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 pt-4 sm:pt-6 lg:pt-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Link 
            href={`/poll/${poll.id}`}
            className="p-2 text-gray-500 hover:text-black rounded-full hover:bg-gray-100 transition-colors"
          >
            <ArrowLeft size={20} className="sm:w-6 sm:h-6" />
          </Link>
          <div className="flex-1">
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{poll.title}</h1>
            {poll.description && (
              <p className="text-sm text-gray-600 mt-1">{poll.description}</p>
            )}
          </div>
        </div>

        {/* Results */}
        <VoteResults pollId={poll.id} shareUrl={shareUrl} />
      </div>
    </div>
  );
}

