import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  canViewIntimateParams,
  computeSecretMatchPreferences,
} from "@/lib/domain/privacy";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const myPrefs = user.profile?.preferences ?? [];

  const myListings = await prisma.listing.findMany({
    where: {
      authorId: user.id,
      status: { in: ["ACTIVE", "MATCHED", "EXPIRED_NO_SELECTION"] },
    },
    orderBy: [{ status: "asc" }, { selectionDeadlineAt: "asc" }],
    include: {
      chat: { select: { id: true, status: true } },
      applications: {
        orderBy: { createdAt: "asc" },
        include: {
          messages: { orderBy: { createdAt: "asc" } },
          applicant: {
            select: {
              id: true,
              isVerified: true,
              karmaScore: true,
              ratingAvg: true,
              ratingsCount: true,
              profile: true,
              photos: {
                where: { isHidden: false },
                orderBy: { order: "asc" },
                take: 2,
                select: { id: true },
              },
            },
          },
        },
      },
    },
  });

  const myApplications = await prisma.application.findMany({
    where: { applicantId: user.id },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      listing: {
        include: {
          chat: { select: { id: true, status: true } },
          author: {
            select: {
              id: true,
              isVerified: true,
              karmaScore: true,
              ratingAvg: true,
              profile: {
                select: {
                  displayName: true,
                  age: true,
                  gender: true,
                  photoPrivacy: true,
                  preferences: true,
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
        },
      },
    },
  });

  const formattedMyListings = myListings.map((l) => ({
    ...l,
    applications: l.applications.map((app) => {
      const prof = app.applicant.profile;
      const canSeeOriginal =
        prof?.photoPrivacy !== "BLUR_UNTIL_MATCH" || app.status === "SELECTED";
      const relation =
        app.status === "SELECTED"
          ? "MATCHED_CHAT"
          : l.intention === "ADULT_18"
          ? "ADULT_APPLICATION"
          : "PUBLIC";
      const showIntimate = canViewIntimateParams(prof?.intimatePrivacy, relation);
      const sharedPreferences = computeSecretMatchPreferences(myPrefs, prof?.preferences);

      return {
        ...app,
        sharedPreferences,
        applicant: {
          ...app.applicant,
          profile: prof
            ? {
                displayName: prof.displayName,
                age: prof.age,
                gender: prof.gender,
                hasPlace: prof.hasPlace,
                stops: prof.stops,
                bio: prof.bio,
                heightCm: prof.heightCm,
                weightKg: prof.weightKg,
                bodyType: prof.bodyType,
                chestSize: showIntimate ? prof.chestSize : null,
                penisSizeCm: showIntimate ? prof.penisSizeCm : null,
              }
            : null,
          photos: app.applicant.photos.map((p) => ({
            id: p.id,
            url: `/api/media/${p.id}?variant=${canSeeOriginal ? "original" : "blurred"}`,
          })),
        },
      };
    }),
  }));

  const formattedMyApplications = myApplications.map((app) => {
    const firstPhoto = app.listing.author.photos[0];
    const canSeeOriginal =
      app.status === "SELECTED" || app.listing.author.profile?.photoPrivacy === "PUBLIC";
    const sharedPreferences = computeSecretMatchPreferences(
      myPrefs,
      app.listing.author.profile?.preferences
    );
    return {
      ...app,
      sharedPreferences,
      listing: {
        ...app.listing,
        author: {
          ...app.listing.author,
          avatarUrl: firstPhoto
            ? `/api/media/${firstPhoto.id}?variant=${canSeeOriginal ? "original" : "blurred"}`
            : null,
        },
      },
    };
  });

  return NextResponse.json({
    myListings: formattedMyListings,
    myApplications: formattedMyApplications,
  });
}
