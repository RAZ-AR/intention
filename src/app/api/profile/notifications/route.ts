import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";


const schema = z.object({
  notificationsEnabled: z.boolean().optional(),
  locale: z.enum(["ru", "en"]).optional(),
});

/**
 * Быстрые настройки человека: весточки вкл/выкл и язык весточек.
 * Отдельный вход, чтобы переключатель языка не требовал сохранять всю анкету.
 */
export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Необходима авторизация" }, { status: 401 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Проверьте настройки" }, { status: 400 });
  }

  const { notificationsEnabled, locale } = parsed.data;

  if (notificationsEnabled !== undefined) {
    await prisma.user.update({
      where: { id: user.id },
      data: { notificationsEnabled },
    });
  }

  if (locale) {
    await prisma.userProfile
      .update({ where: { userId: user.id }, data: { locale } })
      .catch(() => {});
  }

  const updated = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      notificationsEnabled: true,
      telegramId: true,
      profile: { select: { locale: true } },
    },
  });

  return NextResponse.json({
    ok: true,
    notificationsEnabled: updated?.notificationsEnabled ?? true,
    locale: updated?.profile?.locale ?? "ru",
    telegramConnected: Boolean(updated?.telegramId && /^\d+$/.test(updated.telegramId)),
  });
}
