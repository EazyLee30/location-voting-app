import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { nanoid } from 'nanoid';

export async function GET() {
  try {
    const polls = await prisma.poll.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { votes: true }
        }
      }
    });
    return NextResponse.json(polls);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch polls' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, description, latitude, longitude, radius, options, allowMultiple, maxSelections, startTime, endTime } = body;

    if (!title || !latitude || !longitude || !radius || !options || options.length < 2) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 });
    }

    // 验证最大选择数
    const validOptionsCount = options.filter((opt: string) => opt && opt.trim()).length;
    let finalMaxSelections = null;
    if (allowMultiple === true) {
      const requestedMax = maxSelections ? parseInt(maxSelections) : validOptionsCount;
      // 确保不超过选项数量，且至少为1
      finalMaxSelections = Math.min(Math.max(1, requestedMax), validOptionsCount);
    }

    // Generate a simple creator code (6 chars)
    const creatorCode = nanoid(6);

    const poll = await prisma.poll.create({
      data: {
        title,
        description,
        latitude,
        longitude,
        radius,
        allowMultiple: allowMultiple === true,
        maxSelections: finalMaxSelections,
        startTime: startTime ? new Date(startTime) : null,
        endTime: endTime ? new Date(endTime) : null,
        creatorCode,
        options: {
          create: options.map((opt: string, index: number) => ({ 
            text: opt,
            createdAt: new Date(Date.now() + index) // 确保顺序
          }))
        }
      }
    });

    return NextResponse.json({ ...poll, creatorCode });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Failed to create poll' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
    try {
        const body = await request.json();
        const { id, creatorCode, title, description, radius, startTime, endTime, latitude, longitude } = body;

        if (!id || !creatorCode) {
            return NextResponse.json({ error: 'Missing ID or Code' }, { status: 400 });
        }

        const poll = await prisma.poll.findUnique({ where: { id } });
        if (!poll) return NextResponse.json({ error: 'Poll not found' }, { status: 404 });
        
        if (poll.creatorCode !== creatorCode) {
            return NextResponse.json({ error: 'Invalid Creator Code' }, { status: 403 });
        }

        const updated = await prisma.poll.update({
            where: { id },
            data: {
                title,
                description,
                radius,
                latitude,
                longitude,
                startTime: startTime ? new Date(startTime) : null,
                endTime: endTime ? new Date(endTime) : null,
            }
        });

        return NextResponse.json(updated);
    } catch (error) {
        return NextResponse.json({ error: 'Update failed' }, { status: 500 });
    }
}
