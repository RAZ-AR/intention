import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { quantizeCoordinates } from "@/lib/geo";
import { computeBayesianRating } from "@/lib/domain/karma";

const profileUpdateSchema = z.object({
  onboardingCompleted: z.boolean().optional(),
  displayName: z.string().trim().min(2, "Минимум 2 символа").max(40),
  age: z.number().int().min(18, "Только 18+").max(99),
  gender: z.enum(["WOMAN", "MAN", "NON_BINARY", "COUPLE", "TRANS", "OTHER"]),
  lookingForGenders: z
    .array(z.enum(["WOMAN", "MAN", "NON_BINARY", "COUPLE", "TRANS", "OTHER"]))
    .min(1),
  intentions: z
    .array(z.enum(["COFFEE", "WALK", "DINNER", "DATE", "FLIRT", "ADULT_18"]))
    .min(1),
  preferences: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  hasPlace: z.enum(["HAS_PLACE", "NO_PLACE", "NEUTRAL", "HOTEL_SPLIT"]),
  stops: z.array(z.string().trim().min(1).max(40)).max(12),
  bio: z.string().trim().max(300).default(""),
  city: z.string().trim().min(2).max(50),
  district: z.string().trim().min(1).max(60),
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  heightCm: z.number().int().min(120).max(230).nullable().optional(),
  weightKg: z.number().int().min(35).max(220).nullable().optional(),
  bodyType: z
    .enum(["SLIM", "ATHLETIC", "AVERAGE", "CURVY", "MUSCULAR", "PLUS", "OTHER"])
    .nullable()
    .optional(),
  chestSize: z.string().trim().max(10).nullable().optional(),
  penisSizeCm: z.number().int().min(6).max(32).nullable().optional(),
  intimatePrivacy: z.enum(["HIDDEN", "ON_ADULT_APPLY", "ON_MATCH_ONLY"]).optional(),
  photoPrivacy: z.enum(["BLUR_UNTIL_APPLY", "BLUR_UNTIL_MATCH", "PUBLIC"]),
  showAdultContent: z.boolean(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const revealedReviews = await prisma.meetingReview.findMany({
    where: { targetUserId: user.id, isRevealed: true },
    select: {
      punctuality: true,
      accuracy: true,
      boundaries: true,
      communication: true,
      trust: true,
    },
  });

  const karmaEvents = await prisma.karmaEvent.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  const stats = computeBayesianRating(revealedReviews);

  const publicPhotos = user.photos
    .filter((p) => !p.isHidden)
    .map((p) => ({
      id: p.id,
      order: p.order,
      isHidden: false,
      url: `/api/media/${p.id}?variant=original`,
      blurredUrl: `/api/media/${p.id}?variant=blurred`,
    }));

  const hiddenPhotos = user.photos
    .filter((p) => p.isHidden)
    .map((p) => ({
      id: p.id,
      order: p.order,
      isHidden: true,
      url: `/api/media/${p.id}?variant=original`,
      blurredUrl: `/api/media/${p.id}?variant=blurred`,
    }));

  return NextResponse.json({
    user: {
      id: user.id,
      isVerified: user.isVerified,
      verifiedAt: user.verifiedAt,
      karmaScore: user.karmaScore,
      ratingAvg: user.ratingAvg,
      ratingsCount: user.ratingsCount,
      notificationsEnabled: user.notificationsEnabled,
      telegramConnected: Boolean(user.telegramId && /^\d+$/.test(user.telegramId)),
      profile: user.profile,
      photos: publicPhotos,
      hiddenPhotos,
    },
    breakdown: stats.breakdown,
    karmaEvents,
  });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const json = await request.json();
  const parsed = profileUpdateSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Проверьте поля профиля", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const { approxLat, approxLng } =
    data.lat !== undefined || data.lng !== undefined
      ? quantizeCoordinates(data.lat, data.lng)
      : {
          approxLat: user.profile?.approxLat ?? null,
          approxLng: user.profile?.approxLng ?? null,
        };

  const fields = {
    onboardingCompleted: data.onboardingCompleted ?? user.profile?.onboardingCompleted ?? true,
    displayName: data.displayName,
    age: data.age,
    gender: data.gender,
    lookingForGenders: data.lookingForGenders,
    intentions: data.intentions,
    preferences: data.preferences ?? user.profile?.preferences ?? [],
    hasPlace: data.hasPlace,
    stops: data.stops,
    bio: data.bio,
    city: data.city,
    district: data.district,
    approxLat,
    approxLng,
    heightCm: data.heightCm ?? null,
    weightKg: data.weightKg ?? null,
    bodyType: data.bodyType ?? null,
    chestSize: data.chestSize || null,
    penisSizeCm: data.penisSizeCm ?? null,
    intimatePrivacy: data.intimatePrivacy ?? user.profile?.intimatePrivacy ?? "ON_MATCH_ONLY",
    photoPrivacy: data.photoPrivacy,
    showAdultContent: data.showAdultContent,
  };

  const profile = await prisma.userProfile.upsert({
    where: { userId: user.id },
    update: fields,
    create: {
      userId: user.id,
      ...fields,
    },
  });

  return NextResponse.json({ profile });
}
