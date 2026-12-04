import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { purgeMediaKey, saveProfilePhoto } from "@/lib/media";

const MAX_PUBLIC_PHOTOS = 4;
const MAX_HIDDEN_PHOTOS = 6;
const MAX_SIZE_BYTES = 8 * 1024 * 1024;

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const formData = await request.formData();
  const isHidden = String(formData.get("isHidden") || "false") === "true";
  const maxAllowed = isHidden ? MAX_HIDDEN_PHOTOS : MAX_PUBLIC_PHOTOS;

  const count = await prisma.userPhoto.count({
    where: { userId: user.id, isHidden },
  });
  if (count >= maxAllowed) {
    return NextResponse.json(
      {
        error: isHidden
          ? `В скрытом альбоме можно хранить максимум ${MAX_HIDDEN_PHOTOS} фото`
          : `В профиле можно загрузить максимум ${MAX_PUBLIC_PHOTOS} фото`,
      },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Файл изображения не передан" }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Допускаются только изображения" }, { status: 400 });
  }
  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json({ error: "Максимальный размер фото — 8 МБ" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { originalKey, blurredKey } = await saveProfilePhoto(buffer);

  const photo = await prisma.userPhoto.create({
    data: {
      userId: user.id,
      originalKey,
      blurredKey,
      isHidden,
      order: count,
    },
  });

  return NextResponse.json({
    photo: {
      id: photo.id,
      order: photo.order,
      isHidden: photo.isHidden,
      url: `/api/media/${photo.id}?variant=original`,
      blurredUrl: `/api/media/${photo.id}?variant=blurred`,
    },
  });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const photoId = searchParams.get("id");
  if (!photoId) {
    return NextResponse.json({ error: "id фото обязателен" }, { status: 400 });
  }

  const photo = await prisma.userPhoto.findFirst({
    where: { id: photoId, userId: user.id },
  });
  if (!photo) {
    return NextResponse.json({ error: "Фото не найдено" }, { status: 404 });
  }

  await prisma.userPhoto.delete({ where: { id: photo.id } });
  await Promise.all([purgeMediaKey(photo.originalKey), purgeMediaKey(photo.blurredKey)]);

  return NextResponse.json({ ok: true });
}
