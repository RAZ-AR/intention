import { PrismaClient } from "@prisma/client";
import { computeSelectionDeadline } from "../src/lib/domain/listing-lifecycle";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Intention database...");

  // Upsert 3 demo users for multi-actor testing (Author, Applicant 1, Applicant 2)
  const mira = await prisma.user.upsert({
    where: { email: "mira@intention.local" },
    update: {},
    create: {
      email: "mira@intention.local",
      telegramId: "100001",
      isVerified: true,
      verifiedAt: new Date(),
      karmaScore: 118,
      ratingAvg: 9.1,
      ratingsCount: 6,
      profile: {
        create: {
          onboardingCompleted: true,
          displayName: "Мира",
          age: 27,
          gender: "WOMAN",
          lookingForGenders: ["MAN", "NON_BINARY", "WOMAN"],
          intentions: ["COFFEE", "WALK", "DATE"],
          preferences: ["deep_talk", "tactile", "spontaneous", "no_rush"],
          hasPlace: "NEUTRAL",
          stops: ["no_smoking", "no_photos", "strict_time"],
          bio: "Люблю спонтанный кофе и живые разговоры без часовых переписок.",
          city: "Москва",
          district: "Патриаршие",
          approxLat: 55.765,
          approxLng: 37.595,
          heightCm: 168,
          weightKg: 56,
          bodyType: "SLIM",
          chestSize: "B",
          intimatePrivacy: "ON_MATCH_ONLY",
          photoPrivacy: "BLUR_UNTIL_APPLY",
          showAdultContent: false,
        },
      },
    },
  });

  const alex = await prisma.user.upsert({
    where: { email: "alex@intention.local" },
    update: {},
    create: {
      email: "alex@intention.local",
      telegramId: "100002",
      isVerified: true,
      verifiedAt: new Date(),
      karmaScore: 112,
      ratingAvg: 8.8,
      ratingsCount: 4,
      profile: {
        create: {
          onboardingCompleted: true,
          displayName: "Алекс",
          age: 30,
          gender: "MAN",
          lookingForGenders: ["WOMAN", "NON_BINARY"],
          intentions: ["DINNER", "FLIRT", "DATE", "ADULT_18"],
          preferences: ["tactile", "dominant", "night_owl", "no_rush", "open_minded"],
          hasPlace: "HAS_PLACE",
          stops: ["no_photos", "one_on_one", "no_substances"],
          bio: "Ценю честность, пунктуальность и уважение личных границ.",
          city: "Москва",
          district: "Китай-город",
          approxLat: 55.755,
          approxLng: 37.63,
          heightCm: 183,
          weightKg: 81,
          bodyType: "ATHLETIC",
          penisSizeCm: 18,
          intimatePrivacy: "ON_ADULT_APPLY",
          photoPrivacy: "BLUR_UNTIL_APPLY",
          showAdultContent: true,
        },
      },
    },
  });

  const kai = await prisma.user.upsert({
    where: { email: "kai@intention.local" },
    update: {},
    create: {
      email: "kai@intention.local",
      telegramId: "100003",
      isVerified: false,
      karmaScore: 100,
      ratingAvg: 7.5,
      ratingsCount: 0,
      profile: {
        create: {
          displayName: "Кай",
          age: 25,
          gender: "NON_BINARY",
          lookingForGenders: ["WOMAN", "MAN", "NON_BINARY", "TRANS"],
          intentions: ["WALK", "COFFEE", "FLIRT"],
          hasPlace: "NO_PLACE",
          stops: ["no_alcohol", "no_photos"],
          bio: "Вечерние прогулки по центру, спешелти кофе и тёплый вайб.",
          city: "Москва",
          district: "Хамовники",
          approxLat: 55.735,
          approxLng: 37.58,
          photoPrivacy: "BLUR_UNTIL_MATCH",
          showAdultContent: false,
        },
      },
    },
  });

  const existingListings = await prisma.listing.count();
  if (existingListings === 0) {
    const now = new Date();
    const in90Min = new Date(now.getTime() + 90 * 60 * 1000);
    const in3Hours = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    const in5Hours = new Date(now.getTime() + 5 * 60 * 60 * 1000);

    await prisma.listing.create({
      data: {
        authorId: mira.id,
        body: "Через полтора часа освобождаюсь рядом с Патриками. Хочу выпить фильтр-кофе и прогуляться минут 40–60. Без пафоса, просто живой разговор.",
        intention: "COFFEE",
        placeOption: "NEUTRAL",
        targetGenders: ["MAN", "NON_BINARY", "WOMAN"],
        stops: ["no_smoking", "no_photos", "strict_time"],
        city: "Москва",
        district: "Патриаршие",
        approxLat: 55.765,
        approxLng: 37.595,
        startsAt: in90Min,
        selectionLeadMinutes: 60,
        selectionDeadlineAt: computeSelectionDeadline(in90Min, 60),
        status: "ACTIVE",
      },
    });

    await prisma.listing.create({
      data: {
        authorId: alex.id,
        body: "Вечерний коктейль в тихом баре на Китай-городе, дальше по настроению. У меня есть уютная квартира неподалёку, но ни на чём не настаиваю — главное совпасть по вайбу.",
        intention: "DINNER",
        placeOption: "HAS_PLACE",
        targetGenders: ["WOMAN", "NON_BINARY"],
        stops: ["no_photos", "one_on_one"],
        city: "Москва",
        district: "Китай-город",
        approxLat: 55.755,
        approxLng: 37.63,
        startsAt: in3Hours,
        selectionLeadMinutes: 30,
        selectionDeadlineAt: computeSelectionDeadline(in3Hours, 30),
        status: "ACTIVE",
      },
    });

    await prisma.listing.create({
      data: {
        authorId: alex.id,
        body: "Поздний приватный вечер 18+, строго 1-на-1, полная конфиденциальность. Есть место в центре, заранее обсудим границы и стопы в 3 вопросах.",
        intention: "ADULT_18",
        placeOption: "HAS_PLACE",
        targetGenders: ["WOMAN"],
        stops: ["no_photos", "one_on_one", "no_substances"],
        city: "Москва",
        district: "Китай-город",
        approxLat: 55.755,
        approxLng: 37.63,
        startsAt: in5Hours,
        selectionLeadMinutes: 60,
        selectionDeadlineAt: computeSelectionDeadline(in5Hours, 60),
        status: "ACTIVE",
      },
    });
  }

  console.log("Seed complete:", { mira: mira.id, alex: alex.id, kai: kai.id });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
