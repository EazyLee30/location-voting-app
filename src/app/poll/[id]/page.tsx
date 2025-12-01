import { prisma } from "@/lib/prisma";
import VoteInterface from "@/components/VoteInterface";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Share2 } from "lucide-react";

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
      },
    },
  });

  if (!poll) {
    notFound();
  }

  return (
    <div className="pb-10">
      <div className="flex justify-between items-center mb-6">
        <Link href="/" className="p-2 -ml-2 text-gray-500 hover:text-black rounded-full hover:bg-gray-100 transition-colors">
          <ArrowLeft size={24} />
        </Link>
        {/* Simple share placeholder */}
        <button className="p-2 text-gray-500 hover:text-black rounded-full hover:bg-gray-100 transition-colors">
          <Share2 size={20} />
        </button>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm mb-6">
        <h1 className="text-2xl font-bold mb-3 text-gray-900 leading-snug">{poll.title}</h1>
        {poll.description && (
          <p className="text-gray-600 leading-relaxed">{poll.description}</p>
        )}
        <div className="mt-4 pt-4 border-t border-gray-100 flex gap-4 text-xs text-gray-400">
            <span>📅 {new Date(poll.createdAt).toLocaleDateString()}</span>
            <span>📍 半径 {poll.radius}m</span>
        </div>
      </div>

      <VoteInterface initialPoll={poll} />
    </div>
  );
}
