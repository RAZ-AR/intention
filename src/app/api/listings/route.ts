import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { formatDistanceBucket, quantizeCoordinates } from "@/lib/geo";
import {
  isValidLeadMinutes,
  MAX_ACTIVE_LISTINGS_PER_USER,
  validateListingBody,
  validateNewListingWindow,
} from "@/lib/domain/listing-lifecycle";

const intentionFilterSchema = z.enum([
  "COFFEE",
  "WALK",
  "DINNER",
  "DATE",
  "FLIRT",
  "ADULT_18",
]);
const placeFilterSchema = z.enum(["HAS_PLACE", "NO_PLACE", "NEUTRAL", "HOTEL_SPLIT"]);
const genderFilterSchema = z.enum(["WOMAN", "MAN", "NON_BINARY", "COUPLE", "TRANS", "OTHER"]);

const createListingSchema = z.object({
  body: z.string(),
  intention: z.enum(["COFFEE", "WALK", "DINNER", "DATE", "FLIRT", "ADULT_18"]),
  placeOption: z.enum(["HAS_PLACE", "NO_PLACE", "NEUTRAL", "HOTEL_SPLIT"]),
  targetGenders: z
    .array(z.enum(["WOMAN", "MAN", "NON_BINARY", "COUPLE", "TRANS", "OTHER"]))
    .min(1, "Выберите хотя бы один гендер"),
  stops: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  city: z.string().trim().min(2).max(50),
  district: z.string().trim().min(1).max(60),
  startsAt: z.string(),
  selectionLeadMinutes: z.number().int(),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
});

export async function GET(request: Request) {
  const viewer = await getSessionUser();
  const { searchParams } = new URL(request.url);

  const q = (searchParams.get("q")?.trim() || "").slice(0, 120);
  const city = searchParams.get("city")?.trim() || "";
  const includeAdult = searchParams.get("adult") === "1";

  const rawIntention = searchParams.get("intention");
  const rawPlace = searchParams.get("placeOption");
  const rawGender = searchParams.get("gender");

  const intentionParsed = rawIntention ? intentionFilterSchema.safeParse(rawIntention) : null;
  if (intentionParsed && !intentionParsed.success) {
    return NextResponse.json({ error: "Некорректный фильтр формата" }, { status: 400 });
  }
  const placeParsed = rawPlace ? placeFilterSchema.safeParse(rawPlace) : null;
  if (placeParsed && !placeParsed.success) {
    return NextResponse.json({ error: "Некорректный фильтр места" }, { status: 400 });
  }
  const genderParsed = rawGender ? genderFilterSchema.safeParse(rawGender) : null;
  if (genderParsed && !genderParsed.success) {
    return NextResponse.json({ error: "Некорректный фильтр гендера" }, { status: 400 });
  }

  const intention = intentionParsed?.data ?? null;
  const placeOption = placeParsed?.data ?? null;
  const targetGender = genderParsed?.data ?? null;

  const now = new Date();

  // Gather blocked user IDs in both directions
  let excludedUserIds: string[] = [];
  if (viewer) {
    const blocks = await prisma.block.findMany({
      where: { OR: [{ blockerId: viewer.id }, { blockedId: viewer.id }] },
      select: { blockerId: true, blockedId: true },
    });
    excludedUserIds = Array.from(
      new Set(
        blocks.map((b) => (b.blockerId === viewer.id ? b.blockedId : b.blockerId))
      )
    );
  }

  const where: Prisma.ListingWhereInput = {
    status: "ACTIVE",
    selectionDeadlineAt: { gt: now },
    ...(excludedUserIds.length > 0 ? { authorId: { notIn: excludedUserIds } } : {}),
    ...(city ? { city } : {}),
    ...(placeOption ? { placeOption } : {}),
    ...(targetGender ? { targetGenders: { has: targetGender } } : {}),
    ...(q
      ? {
          OR: [
            { body: { contains: q, mode: "insensitive" } },
            { district: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  if (intention) {
    // Explicit 18+ filter requires opt-in flag
    if (intention === "ADULT_18" && !includeAdult) {
      return NextResponse.json({ listings: [], adultLocked: true });
    }
    where.intention = intention;
  } else if (!includeAdult) {
    where.intention = { not: "ADULT_18" };
  }

  const listings = await prisma.listing.findMany({
    where,
    orderBy: [{ selectionDeadlineAt: "asc" }, { createdAt: "desc" }],
    take: 50,
    include: {
      author: {
        select: {
          id: true,
          isVerified: true,
          karmaScore: true,
          ratingAvg: true,
          ratingsCount: true,
          profile: {
            select: {
              displayName: true,
              age: true,
              gender: true,
              photoPrivacy: true,
            },
          },
          photos: {
            where: { isHidden: false },
            orderBy: { order: "asc" },
            take: 1,
            select: { id: true },
          },
        },
      },
      _count: { select: { applications: true } },
      ...(viewer
        ? {
            applications: {
              where: { applicantId: viewer.id },
              select: { id: true, status: true },
            },
          }
        : {}),
    },
  });

  const viewerLat = viewer?.profile?.approxLat ?? null;
  const viewerLng = viewer?.profile?.approxLng ?? null;

  const formatted = listings.map((l) => {
    const firstPhoto = l.author.photos[0];
    const isPublicPhoto = l.author.profile?.photoPrivacy === "PUBLIC";
    const avatarUrl = firstPhoto
      ? `/api/media/${firstPhoto.id}?variant=${isPublicPhoto || l.authorId === viewer?.id ? "original" : "blurred"}`
      : null;

    return {
      id: l.id,
      body: l.body,
      intention: l.intention,
      placeOption: l.placeOption,
      targetGenders: l.targetGenders,
      stops: l.stops,
      city: l.city,
      district: l.district,
      distanceBucket: formatDistanceBucket(viewerLat, viewerLng, l.approxLat, l.approxLng),
      startsAt: l.startsAt,
      selectionLeadMinutes: l.selectionLeadMinutes,
      selectionDeadlineAt: l.selectionDeadlineAt,
      status: l.status,
      applicantsCount: l._count.applications,
      isMine: viewer?.id === l.authorId,
      myApplication: "applications" in l && Array.isArray(l.applications) ? l.applications[0] ?? null : null,
      author: {
        id: l.author.id,
        displayName: l.author.profile?.displayName ?? "Участник",
        age: l.author.profile?.age ?? null,
        gender: l.author.profile?.gender ?? "OTHER",
        isVerified: l.author.isVerified,
        karmaScore: l.author.karmaScore,
        ratingAvg: l.author.ratingAvg,
        ratingsCount: l.author.ratingsCount,
        avatarUrl,
        isBlurred: Boolean(firstPhoto && !isPublicPhoto && l.authorId !== viewer?.id),
      },
    };
  });

  return NextResponse.json({ listings: formatted });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  if (!user.isVerified) {
    return NextResponse.json(
      { error: "Для создания объявления пройдите быструю верификацию профиля" },
      { status: 403 }
    );
  }

  const activeCount = await prisma.listing.count({
    where: { authorId: user.id, status: "ACTIVE", selectionDeadlineAt: { gt: new Date() } },
  });
  if (activeCount >= MAX_ACTIVE_LISTINGS_PER_USER) {
    return NextResponse.json(
      { error: `Можно иметь не более ${MAX_ACTIVE_LISTINGS_PER_USER} активных объявлений одновременно` },
      { status: 400 }
    );
  }

  const json = await request.json();
  const parsed = createListingSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Проверьте заполнение карточки", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const bodyCheck = validateListingBody(data.body);
  if (!bodyCheck.ok) {
    return NextResponse.json({ error: bodyCheck.error }, { status: 400 });
  }

  if (!isValidLeadMinutes(data.selectionLeadMinutes)) {
    return NextResponse.json(
      { error: "Дедлайн выбора должен быть за 30 или 60 минут до встречи" },
      { status: 400 }
    );
  }

  const startsAt = new Date(data.startsAt);
  const windowCheck = validateNewListingWindow(startsAt, data.selectionLeadMinutes);
  if (!windowCheck.ok) {
    return NextResponse.json({ error: windowCheck.error }, { status: 400 });
  }

  const { approxLat, approxLng } =
    data.lat !== undefined || data.lng !== undefined
      ? quantizeCoordinates(data.lat, data.lng)
      : {
          approxLat: user.profile?.approxLat ?? null,
          approxLng: user.profile?.approxLng ?? null,
        };

  const listing = await prisma.listing.create({
    data: {
      authorId: user.id,
      body: bodyCheck.trimmed,
      intention: data.intention,
      placeOption: data.placeOption,
      targetGenders: data.targetGenders,
      stops: data.stops,
      city: data.city,
      district: data.district,
      approxLat,
      approxLng,
      startsAt,
      selectionLeadMinutes: data.selectionLeadMinutes,
      selectionDeadlineAt: windowCheck.selectionDeadlineAt,
      status: "ACTIVE",
    },
  });

  return NextResponse.json({ listing }, { status: 201 });
}
