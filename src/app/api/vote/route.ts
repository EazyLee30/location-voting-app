import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDistance } from 'geolib';
import { cookies } from 'next/headers';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { pollId, optionId, userLat, userLng, deviceHash } = body;

    if (!pollId || !optionId || userLat === undefined || userLng === undefined) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // IP Check (Standard)
    const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';
    const userIp = Array.isArray(ip) ? ip[0] : ip;

    // --- SECURITY CHECKS ---

    // 1. IP Check: Has this IP voted for this poll recently?
    // (Allowing multiple votes from same IP but different devices is tricky, usually limit per IP is safer for abuse)
    const ipVote = await prisma.vote.findFirst({
        where: {
            pollId,
            userIp: userIp
        }
    });

    if (ipVote) {
        return NextResponse.json({ error: '该网络环境已经投过票了 (IP限制)' }, { status: 403 });
    }

    // 2. Device Hash Check: Has this device fingerprint voted?
    if (deviceHash) {
        const deviceVote = await prisma.vote.findFirst({
            where: {
                pollId,
                deviceHash: deviceHash
            }
        });
        if (deviceVote) {
            return NextResponse.json({ error: '该设备已经投过票了' }, { status: 403 });
        }
    }

    // 3. Cookie Check (Fallback)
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

    // Fetch the poll
    const poll = await prisma.poll.findUnique({
      where: { id: pollId }
    });

    if (!poll) {
      return NextResponse.json({ error: 'Poll not found' }, { status: 404 });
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

    // --- RECORD VOTE ---

    await prisma.vote.create({
      data: {
        pollId,
        optionId,
        userIp,
        deviceHash
      }
    });

    // Update cookie
    votedPolls.push(pollId);
    
    // Create response
    const response = NextResponse.json({ success: true, distance });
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
