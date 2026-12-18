import { NextResponse } from "next/server";
import { getCronSecret, safeEqualStrings } from "@/lib/config";
import { normalizeLocale } from "@/lib/i18n/config";
import {
  buildTelegramNotification,
  renderTelegramHtml,
  sendTelegramMessage,
} from "@/lib/telegram-notify";
import { getAppUrl } from "@/lib/miniapp";

interface TelegramUpdate {
  message?: {
    text?: string;
    chat?: { id?: number | string };
    from?: { language_code?: string };
  };
}

/**
 * Вход бота: человек жмёт «Старт» в чате с ботом и сразу получает кнопку
 * открытия приложения. Дальше всё происходит внутри миниприложения.
 */
export async function POST(request: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET || getCronSecret();
  if (secret) {
    const provided = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
    if (!safeEqualStrings(provided, secret)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Секрет не настроен" }, { status: 503 });
  }

  const update = (await request.json().catch(() => ({}))) as TelegramUpdate;
  const text = update.message?.text ?? "";
  const chatId = update.message?.chat?.id;

  if (!chatId || !text.startsWith("/start")) {
    return NextResponse.json({ ok: true });
  }

  const locale = normalizeLocale(update.message?.from?.language_code) ?? "ru";
  const built = buildTelegramNotification(locale, "welcome");

  await sendTelegramMessage({
    chatId,
    text: renderTelegramHtml(built),
    buttonText: built.button,
    url: getAppUrl(),
  });

  return NextResponse.json({ ok: true });
}
