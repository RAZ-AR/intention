import { prisma } from "./prisma";
import { INTL_LOCALE, normalizeLocale, translate, type Locale } from "./i18n";
import { getAppPathUrl } from "./miniapp";

export type NotificationKind =
  | "welcome"
  | "new_application"
  | "question"
  | "answer"
  | "selected"
  | "not_selected"
  | "declined"
  | "withdrawn"
  | "chat_message"
  | "photo_request"
  | "photo_sent"
  | "photo_declined"
  | "photo_viewed"
  | "deadline_soon"
  | "expired_no_applicants"
  | "expired_no_selection"
  | "expired_applicant"
  | "review_opened"
  | "verified";

export interface NotificationVars {
  senderName?: string;
  preview?: string;
  intention?: string;
  city?: string;
  district?: string;
  startsAt?: string | Date;
  deadlineAt?: string | Date;
}

export interface NotifyInput {
  userId: string;
  kind: NotificationKind;
  path?: string;
  vars?: NotificationVars;
}

export interface NotifyResult {
  sent: boolean;
  reason?: string;
}

const DEFAULT_PATHS: Record<NotificationKind, string> = {
  welcome: "/",
  new_application: "/requests",
  question: "/requests",
  answer: "/requests",
  selected: "/chats",
  not_selected: "/requests",
  declined: "/requests",
  withdrawn: "/requests",
  chat_message: "/chats",
  photo_request: "/chats",
  photo_sent: "/chats",
  photo_declined: "/chats",
  photo_viewed: "/chats",
  deadline_soon: "/requests",
  expired_no_applicants: "/requests",
  expired_no_selection: "/requests",
  expired_applicant: "/",
  review_opened: "/profile",
  verified: "/profile",
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatWhen(locale: Locale, value: string | Date | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function truncate(value: string, max = 160): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

const TEXTS: Record<
  Locale,
  Record<NotificationKind, { title: string; text: string; button: string }>
> = {
  ru: {
    welcome: {
      title: "👋 Добро пожаловать в intention",
      text: "Здесь встречи с чётким намерением и сроком выбора. Нажмите кнопку ниже — приложение откроется прямо в Telegram.",
      button: "Открыть приложение",
    },
    new_application: {
      title: "🔔 Новый отклик на вашу встречу",
      text: "Кто-то откликнулся. Посмотрите отклик и примите решение до срока выбора.",
      button: "Смотреть отклик",
    },
    question: {
      title: "💬 Новый вопрос по вашему отклику",
      text: "Автор встречи задал вопрос по вашему отклику — ответьте до срока выбора.",
      button: "Открыть отклики",
    },
    answer: {
      title: "💬 Новый ответ на ваш вопрос",
      text: "Участник ответил на ваш вопрос по отклику.",
      button: "Открыть отклики",
    },
    selected: {
      title: "✨ Вас выбрали на встречу!",
      text: "Чат открыт. Договоритесь о деталях — он исчезнет через 12 часов после начала встречи, если оба не сохраните его.",
      button: "Открыть чат",
    },
    not_selected: {
      title: "Встреча выбрала другого участника",
      text: "Автор уже выбрал собеседника для этой встречи. В ленте есть другие живые карточки.",
      button: "Смотреть ленту",
    },
    declined: {
      title: "Отклик отклонён",
      text: "Автор встречи отклонил ваш отклик. Другие карточки уже в ленте.",
      button: "Смотреть ленту",
    },
    withdrawn: {
      title: "Отклик отозван",
      text: "Участник отозвал свой отклик на вашу встречу.",
      button: "Открыть отклики",
    },
    chat_message: {
      title: "💬 Новое сообщение в чате",
      text: "Собеседник написал вам в чате встречи. Содержание здесь не показываем — только внутри приложения.",
      button: "Открыть чат",
    },
    photo_request: {
      title: "🔒 Запрос скрытого фото",
      text: "Собеседник просит фото из вашего скрытого альбома. Отправить или отклонить — только по вашему желанию.",
      button: "Открыть чат",
    },
    photo_sent: {
      title: "🔒 Вам прислали скрытое фото",
      text: "Фото ждёт вас в чате встречи.",
      button: "Открыть чат",
    },
    photo_declined: {
      title: "Запрос скрытого фото отклонён",
      text: "Собеседник отклонил запрос фото. Это нормально — чат продолжается как обычно.",
      button: "Открыть чат",
    },
    photo_viewed: {
      title: "👀 Одноразовое фото открыто",
      text: "Получатель открыл ваше фото на один просмотр. Больше оно недоступно.",
      button: "Открыть чат",
    },
    deadline_soon: {
      title: "⏰ До срока выбора меньше 30 минут",
      text: "Срок выбора по вашей встрече скоро истечёт. Выберите участника сейчас — иначе встреча закроется сама.",
      button: "Выбрать участника",
    },
    expired_no_applicants: {
      title: "Встреча закрылась без откликов",
      text: "Срок выбора истёк, и на карточку никто не откликнулся. Можно создать новую встречу.",
      button: "Создать встречу",
    },
    expired_no_selection: {
      title: "Срок выбора истёк",
      text: "Вы не успели выбрать участника, поэтому встреча закрылась, а отклики отклонены автоматически.",
      button: "Мои карточки",
    },
    expired_applicant: {
      title: "Встреча закрылась без выбора",
      text: "Срок выбора по карточке, на которую вы откликались, истёк. Автор не успел выбрать участника.",
      button: "Смотреть ленту",
    },
    review_opened: {
      title: "⭐ Оценка встречи открыта",
      text: "Оба участника поставили оценки — теперь они видны в профиле.",
      button: "Смотреть профиль",
    },
    verified: {
      title: "✅ Профиль подтверждён",
      text: "Теперь можно создавать встречи и откликаться на чужие карточки.",
      button: "В ленту",
    },
  },
  en: {
    welcome: {
      title: "👋 Welcome to intention",
      text: "Meetups with a clear intention and a selection deadline. Tap below — the app opens right inside Telegram.",
      button: "Open the app",
    },
    new_application: {
      title: "🔔 New request for your meetup",
      text: "Someone just applied. Look at the request and decide before the selection deadline.",
      button: "View request",
    },
    question: {
      title: "💬 New question on your request",
      text: "The meetup author asked you a question — reply before the selection deadline.",
      button: "Open requests",
    },
    answer: {
      title: "💬 New answer to your question",
      text: "The applicant answered your question.",
      button: "Open requests",
    },
    selected: {
      title: "✨ You were chosen for a meetup!",
      text: "The chat is open. Sort out the details — it disappears 12 hours after the meetup starts unless you both save it.",
      button: "Open chat",
    },
    not_selected: {
      title: "This meetup chose someone else",
      text: "The author has already picked a person for this meetup. More live cards are waiting in the feed.",
      button: "See the feed",
    },
    declined: {
      title: "Your request was declined",
      text: "The author declined your request. Other cards are already in the feed.",
      button: "See the feed",
    },
    withdrawn: {
      title: "A request was withdrawn",
      text: "Someone withdrew their request for your meetup.",
      button: "Open requests",
    },
    chat_message: {
      title: "💬 New chat message",
      text: "Your meetup partner wrote to you. We keep the content inside the app — nothing is shown here.",
      button: "Open chat",
    },
    photo_request: {
      title: "🔒 Hidden photo requested",
      text: "Your partner is asking for a photo from your hidden album. Sending is always your choice.",
      button: "Open chat",
    },
    photo_sent: {
      title: "🔒 A hidden photo was sent to you",
      text: "The photo is waiting in your meetup chat.",
      button: "Open chat",
    },
    photo_declined: {
      title: "Hidden photo request declined",
      text: "Your partner declined the photo request. That's fine — the chat goes on as usual.",
      button: "Open chat",
    },
    photo_viewed: {
      title: "👀 One-time photo opened",
      text: "The recipient opened your one-view photo. It's no longer available.",
      button: "Open chat",
    },
    deadline_soon: {
      title: "⏰ Less than 30 minutes to choose",
      text: "The selection deadline for your meetup is almost here. Pick someone now — otherwise the meetup closes on its own.",
      button: "Choose a participant",
    },
    expired_no_applicants: {
      title: "Your meetup closed with no requests",
      text: "The selection deadline passed and nobody applied to this card. You can create a new meetup.",
      button: "Create a meetup",
    },
    expired_no_selection: {
      title: "The selection deadline has passed",
      text: "No one was chosen in time, so the meetup closed and all requests were declined automatically.",
      button: "My cards",
    },
    expired_applicant: {
      title: "That meetup closed without a choice",
      text: "The selection deadline passed for a card you applied to. The author didn't get to choose.",
      button: "See the feed",
    },
    review_opened: {
      title: "⭐ Meetup ratings are open",
      text: "Both of you rated the meetup — the results are now visible in your profile.",
      button: "See my profile",
    },
    verified: {
      title: "✅ Profile verified",
      text: "You can now create meetups and apply to other people's cards.",
      button: "To the feed",
    },
  },
};

export function buildTelegramNotification(
  locale: Locale,
  kind: NotificationKind,
  vars: NotificationVars = {}
): { title: string; text: string; button: string } {
  const base = TEXTS[locale][kind];
  const lines: string[] = [base.text];

  if (vars.intention) {
    const labelKey = `intention.${vars.intention}.label` as Parameters<typeof translate>[1];
    const label = translate(locale, labelKey);
    const when = formatWhen(locale, vars.startsAt);
    const place = [vars.city, vars.district].filter(Boolean).join(", ");
    const details = [label, when, place].filter(Boolean).join(" · ");
    if (details) lines.push(details);
  }

  if (vars.senderName) {
    lines.push(locale === "ru" ? `От: ${vars.senderName}` : `From: ${vars.senderName}`);
  }

  if (vars.preview) {
    lines.push(`«${truncate(vars.preview)}»`);
  }

  const deadline = formatWhen(locale, vars.deadlineAt);
  if (deadline) {
    lines.push(locale === "ru" ? `Срок выбора: ${deadline}` : `Selection deadline: ${deadline}`);
  }

  return { title: base.title, text: lines.join("\n"), button: base.button };
}

/** Итоговый HTML для Telegram: всё, что пришло от людей, экранируем здесь, один раз. */
export function renderTelegramHtml(built: { title: string; text: string }): string {
  return `<b>${escapeHtml(built.title)}</b>\n\n${escapeHtml(built.text)}`;
}

export interface SendTelegramParams {
  chatId: string | number;
  text: string;
  buttonText?: string;
  url?: string;
  botToken?: string;
}

export async function sendTelegramMessage(
  params: SendTelegramParams
): Promise<{ sent: boolean; blocked?: boolean; reason?: string }> {
  const botToken = params.botToken || process.env.TELEGRAM_BOT_TOKEN || "";
  if (!botToken) return { sent: false, reason: "not_configured" };

  const chatId = String(params.chatId);
  if (!/^-?\d+$/.test(chatId)) return { sent: false, reason: "invalid_chat" };

  try {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: params.text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        ...(params.url && params.buttonText
          ? {
              reply_markup: {
                inline_keyboard: [[{ text: params.buttonText, url: params.url }]],
              },
            }
          : {}),
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (response.ok) return { sent: true };

    const payload = (await response.json().catch(() => null)) as {
      description?: string;
    } | null;
    const description = payload?.description ?? "";
    if (response.status === 403 && /blocked/i.test(description)) {
      return { sent: false, blocked: true, reason: "blocked" };
    }
    return { sent: false, reason: `telegram_${response.status}` };
  } catch {
    return { sent: false, reason: "network" };
  }
}

/**
 * Главная весточка: находит человека, выбирает язык его профиля,
 * собирает текст и отправляет в Telegram. Никогда не бросает ошибку —
 * событие в приложении важнее доставки весточки.
 */
export async function notifyUser(input: NotifyInput): Promise<NotifyResult> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: input.userId },
      select: {
        telegramId: true,
        notificationsEnabled: true,
        profile: { select: { locale: true } },
      },
    });

    if (!user?.telegramId) return { sent: false, reason: "no_telegram" };
    if (!user.notificationsEnabled) return { sent: false, reason: "disabled" };

    const locale: Locale = normalizeLocale(user.profile?.locale) ?? "ru";
    const built = buildTelegramNotification(locale, input.kind, input.vars);
    const path = input.path ?? DEFAULT_PATHS[input.kind];
    const result = await sendTelegramMessage({
      chatId: user.telegramId,
      text: renderTelegramHtml(built),
      buttonText: built.button,
      url: getAppPathUrl(path),
    });

    if (result.blocked) {
      await prisma.user
        .update({ where: { id: input.userId }, data: { notificationsEnabled: false } })
        .catch(() => {});
    }

    return result;
  } catch {
    return { sent: false, reason: "error" };
  }
}

export async function notifyMany(inputs: NotifyInput[]): Promise<void> {
  const unique = new Map<string, NotifyInput>();
  for (const input of inputs) {
    const key = `${input.userId}:${input.kind}:${input.path ?? ""}`;
    if (!unique.has(key)) unique.set(key, input);
  }
  await Promise.allSettled(Array.from(unique.values()).map((input) => notifyUser(input)));
}

export function listingVars(listing: {
  intention: string;
  city: string;
  district: string;
  startsAt: Date;
  selectionDeadlineAt?: Date;
}): NotificationVars {
  return {
    intention: listing.intention,
    city: listing.city,
    district: listing.district,
    startsAt: listing.startsAt,
    deadlineAt: listing.selectionDeadlineAt,
  };
}
