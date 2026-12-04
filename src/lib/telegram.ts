import crypto from "crypto";

export interface TelegramUserPayload {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

/**
 * Validates Telegram Mini App `initData` string using HMAC-SHA256
 * per Telegram Bot API specification.
 */
export function verifyTelegramInitData(
  initData: string,
  botToken: string
): { valid: true; user: TelegramUserPayload } | { valid: false; error: string } {
  if (!initData || !botToken) {
    return { valid: false, error: "Отсутствуют initData или токен бота" };
  }

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) {
    return { valid: false, error: "Отсутствует подпись hash" };
  }

  const authDateRaw = params.get("auth_date");
  if (authDateRaw) {
    const authDate = Number(authDateRaw);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(authDate) || nowSec - authDate > 86400) {
      return { valid: false, error: "Срок действия Telegram initData истёк" };
    }
  }

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== "hash") {
      pairs.push(`${key}=${value}`);
    }
  });
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const secretKey = crypto
    .createHmac("sha256", "WebAppData")
    .update(botToken)
    .digest();

  const expectedHash = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  const hashBuf = Buffer.from(hash, "hex");
  const expectedBuf = Buffer.from(expectedHash, "hex");
  if (hashBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(hashBuf, expectedBuf)) {
    return { valid: false, error: "Некорректная подпись Telegram initData" };
  }

  const userRaw = params.get("user");
  if (!userRaw) {
    return { valid: false, error: "В initData отсутствует объект user" };
  }

  try {
    const user = JSON.parse(userRaw) as TelegramUserPayload;
    if (!user?.id) {
      return { valid: false, error: "Некорректный user в initData" };
    }
    return { valid: true, user };
  } catch {
    return { valid: false, error: "Ошибка разбора user JSON в initData" };
  }
}
