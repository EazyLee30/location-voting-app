import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const id = (await params).id;
  try {
    // 获取设备指纹（如果提供）
    const deviceHash = request.headers.get('x-device-hash') || null;
    
    // 并行查询投票、用户已投票选项和参与人数（优化性能，使用索引快速查询）
    const [poll, userVotes, participantCount] = await Promise.all([
      prisma.poll.findUnique({
        where: { id },
        include: {
          options: {
            include: {
              _count: {
                select: { votes: true }
              }
            },
            orderBy: {
              createdAt: 'asc' // 按创建时间排序，保持选项顺序一致
            }
          }
        }
      }),
      // 如果提供了设备指纹，使用索引快速查询用户已投票的选项
      deviceHash ? prisma.vote.findMany({
        where: {
          pollId: id,
          deviceHash: deviceHash
        },
        select: {
          optionId: true
        },
        // 使用已有索引 [pollId, deviceHash] 优化查询
      }) : Promise.resolve([]),
      // 计算参与人数（不同deviceHash的数量）
      prisma.vote.groupBy({
        by: ['deviceHash'],
        where: {
          pollId: id,
          deviceHash: { not: null }
        },
        _count: true
      }).then(result => result.length)
    ]);

    if (!poll) {
      return NextResponse.json({ error: 'Poll not found' }, { status: 404 });
    }

    // 提取用户已投票的选项ID
    const userVotedOptionIds = userVotes.map(v => v.optionId);

    return NextResponse.json({
      ...poll,
      userVotedOptionIds, // 返回用户已投票的选项ID数组
      participantCount // 返回参与人数（不同设备数）
    });
  } catch (error) {
    console.error('Failed to fetch poll:', error);
    return NextResponse.json({ error: 'Failed to fetch poll' }, { status: 500 });
  }
}

