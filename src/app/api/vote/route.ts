import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDistance } from 'geolib';
import { cookies } from 'next/headers';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    // 支持单选项（optionId）和多选项（optionIds）
    const { pollId, optionId, optionIds, userLat, userLng, deviceHash } = body;

    // 确定要投票的选项ID数组（去重）
    const targetOptionIds = optionIds && Array.isArray(optionIds) 
      ? [...new Set(optionIds)] // 去重
      : (optionId ? [optionId] : []);

    if (!pollId || targetOptionIds.length === 0 || userLat === undefined || userLng === undefined) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // IP Check - 获取真实客户端 IP（仅用于记录，不用于限制）
    // 优先从 X-Real-IP (Nginx 设置)，其次从 X-Forwarded-For
    let userIp = request.headers.get('x-real-ip') || 
                 request.headers.get('x-forwarded-for') || 
                 '127.0.0.1';
    
    // X-Forwarded-For 可能包含多个 IP，取第一个（真实客户端 IP）
    if (userIp.includes(',')) {
      userIp = userIp.split(',')[0].trim();
    }
    
    // 移除端口号（如果有）
    if (userIp.includes(':')) {
      userIp = userIp.split(':')[0].trim();
    }

    // --- SECURITY CHECKS ---
    // 限制同一设备（浏览器）不能刷票，允许同一 IP 下不同设备投票

    // 1. Device Hash Check: 设备指纹检查 - 防止同一设备多浏览器刷票
    // 这是主要限制方式，基于浏览器指纹识别同一设备
    // 使用组合指纹（包括屏幕、时区、语言等），
    // 即使使用不同浏览器、无痕模式，同一设备的指纹组合通常相同，无法绕过
    // 注意：对于多选投票，每个设备只能投一次（可以选择多个选项，但整个投票只能提交一次）
    if (!deviceHash) {
      return NextResponse.json({ 
        error: '设备信息获取失败，请刷新页面后重试' 
      }, { status: 400 });
    }

    // 检查该设备是否已经对这个投票投过票（使用索引优化查询）
    // 使用 findFirst 配合索引 [pollId, deviceHash] 快速查询
    const deviceVote = await prisma.vote.findFirst({
        where: {
            pollId,
            deviceHash: deviceHash
        },
        select: {
            id: true // 只选择 id 字段，减少数据传输
        }
    });

    if (deviceVote) {
        return NextResponse.json({ 
            error: '您已经投过票了' 
        }, { status: 403 });
    }
    
    // 额外检查：基于 IP + 设备指纹的组合（更严格的检查）
    // 如果同一 IP 下有多个相似指纹尝试投票，也可能是刷票行为
    // 这里先不做额外限制，只记录日志

    // 2. Cookie Check (辅助检查)
    const cookieStore = await cookies();
    const votedPollsCookie = cookieStore.get('voted_polls');
    let votedPolls: string[] = [];
    if (votedPollsCookie) {
      try { votedPolls = JSON.parse(votedPollsCookie.value); } catch (e) {}
    }
    if (votedPolls.includes(pollId)) {
        return NextResponse.json({ error: '您已经投过票了' }, { status: 403 });
    }

    // --- LOGIC CHECKS ---

    // Fetch the poll with options
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      include: {
        options: {
          select: { id: true }
        }
      }
    });

    if (!poll) {
      return NextResponse.json({ error: 'Poll not found' }, { status: 404 });
    }

    // 验证所有选项都属于该投票
    const validOptionIds = poll.options.map(opt => opt.id);
    const invalidOptions = targetOptionIds.filter(id => !validOptionIds.includes(id));
    if (invalidOptions.length > 0) {
      return NextResponse.json({ error: 'Invalid option IDs' }, { status: 400 });
    }

    // 多选模式验证
    if (targetOptionIds.length > 1 && !poll.allowMultiple) {
      return NextResponse.json({ error: 'This poll does not allow multiple selections' }, { status: 400 });
    }

    // 验证选择数量不超过最大限制
    if (poll.allowMultiple && poll.maxSelections && targetOptionIds.length > poll.maxSelections) {
      return NextResponse.json({ 
        error: `Maximum ${poll.maxSelections} option(s) allowed, but ${targetOptionIds.length} selected` 
      }, { status: 400 });
    }

    // Time Check
    const now = new Date();
    if (poll.startTime && new Date(poll.startTime) > now) {
        return NextResponse.json({ error: '投票尚未开始' }, { status: 403 });
    }
    if (poll.endTime && new Date(poll.endTime) < now) {
        return NextResponse.json({ error: '投票已结束' }, { status: 403 });
    }

    // Distance Check
    const distance = getDistance(
      { latitude: userLat, longitude: userLng },
      { latitude: poll.latitude, longitude: poll.longitude }
    );

    if (distance > poll.radius) {
      return NextResponse.json({ 
        error: `您不在允许的投票范围内 (距离: ${distance}米, 限制: ${poll.radius}米)`,
        allowed: false,
        distance 
      }, { status: 403 });
    }

    // --- RECORD VOTES (使用事务确保原子性) ---
    // 为每个选项创建投票记录，使用事务确保要么全部成功，要么全部失败
    
    await prisma.$transaction(
      targetOptionIds.map(optionId =>
        prisma.vote.create({
          data: {
            pollId,
            optionId,
            userIp,
            deviceHash
          }
        })
      )
    );

    // Update cookie
    votedPolls.push(pollId);
    
    // Create response
    const response = NextResponse.json({ 
      success: true, 
      distance,
      optionIds: targetOptionIds,
      count: targetOptionIds.length
    });
    response.cookies.set('voted_polls', JSON.stringify(votedPolls), {
        httpOnly: true,
        maxAge: 60 * 60 * 24 * 365, // 1 year
        path: '/',
    });

    return response;

  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Voting failed' }, { status: 500 });
  }
}
