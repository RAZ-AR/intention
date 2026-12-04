import { NextResponse } from "next/server";
import { getSessionUser, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isDevAuthEnabled } from "@/lib/config";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  let devUsers: { id: string; displayName: string; isVerified: boolean }[] = [];
  if (isDevAuthEnabled()) {
    const all = await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      take: 10,
      include: { profile: true },
    });
    devUsers = all.map((u) => ({
      id: u.id,
      displayName: u.profile?.displayName ?? u.email ?? u.id.slice(0, 6),
      isVerified: u.isVerified,
    }));
  }

  return NextResponse.json({
    user: {
      id: user.id,
      isVerified: user.isVerified,
      verifiedAt: user.verifiedAt,
      karmaScore: user.karmaScore,
      ratingAvg: user.ratingAvg,
      ratingsCount: user.ratingsCount,
      profile: user.profile,
      photos: user.photos.map((p) => ({
        id: p.id,
        order: p.order,
        url: `/api/media/${p.id}?variant=original`,
        blurredUrl: `/api/media/${p.id}?variant=blurred`,
      })),
    },
    devUsers,
  });
}

// Dev-only quick user switcher for testing multi-actor flows (Author vs Applicant)
export async function POST(request: Request) {
  if (!isDevAuthEnabled()) {
    return NextResponse.json({ error: "Not available" }, { status: 403 });
  }
  const body = (await request.json()) as { userId?: string };
  if (!body.userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }
  const target = await prisma.user.findUnique({ where: { id: body.userId } });
  if (!target) {
    return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });
  }
  await setSessionCookie(target.id);
  return NextResponse.json({ ok: true, userId: target.id });
}
