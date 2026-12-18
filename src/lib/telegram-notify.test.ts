import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildTelegramNotification,
  escapeHtml,
  renderTelegramHtml,
  sendTelegramMessage,
} from "./telegram-notify";
import { getStartParamPath } from "./miniapp";

describe("buildTelegramNotification", () => {
  it("собирает русскую весточку по отклику с местом и временем", () => {
    const built = buildTelegramNotification("ru", "new_application", {
      intention: "COFFEE",
      city: "Ереван",
      district: "Кентрон",
      startsAt: "2026-12-09T18:00:00.000Z",
      senderName: "Мира",
    });
    expect(built.title).toContain("Новый отклик");
    expect(built.text).toContain("Кофе");
    expect(built.text).toContain("Ереван");
    expect(built.text).toContain("От: Мира");
    expect(built.button).toBeTruthy();
  });

  it("собирает английскую весточку по сроку выбора", () => {
    const built = buildTelegramNotification("en", "deadline_soon", {
      deadlineAt: "2026-12-09T18:00:00.000Z",
    });
    expect(built.title).toContain("30 minutes");
    expect(built.text).toContain("Selection deadline:");
  });

  it("в чате никогда не показывает содержание сообщения", () => {
    const built = buildTelegramNotification("ru", "chat_message");
    expect(built.text).toContain("Содержание здесь не показываем");
  });

  it("экранирует ввод человека в итоговом тексте", () => {
    const built = buildTelegramNotification("ru", "question", {
      preview: "<script>alert(1)</script>",
    });
    const html = renderTelegramHtml(built);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(escapeHtml(`a & "b"`)).toBe("a &amp; &quot;b&quot;");
  });
});

describe("sendTelegramMessage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("без ключа бота ничего не шлёт и не падает", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    const result = await sendTelegramMessage({ chatId: "123", text: "hi" });
    expect(result).toEqual({ sent: false, reason: "not_configured" });
  });

  it("отправляет текст с кнопкой открытия приложения", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendTelegramMessage({
      chatId: "123",
      text: "<b>hi</b>",
      buttonText: "Открыть",
      url: "https://example.com/chats/1",
      botToken: "test-key",
    });

    expect(result.sent).toBe(true);
    const body = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(body.chat_id).toBe("123");
    expect(body.reply_markup.inline_keyboard[0][0].url).toBe("https://example.com/chats/1");
  });

  it("помечает заблокировавшего человека", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({ description: "Forbidden: bot was blocked by the user" }),
      })
    );
    const result = await sendTelegramMessage({
      chatId: "123",
      text: "hi",
      botToken: "test-key",
    });
    expect(result.blocked).toBe(true);
  });
});

describe("getStartParamPath", () => {
  it("ведёт кнопку чата сразу в нужный чат", () => {
    expect(getStartParamPath("chat_abc-123")).toBe("/chats/abc-123");
    expect(getStartParamPath("listing_xyz")).toBe("/?listing=xyz");
    expect(getStartParamPath("requests")).toBe("/requests");
  });

  it("чужие адреса не пропускает", () => {
    expect(getStartParamPath("../../etc")).toBeNull();
    expect(getStartParamPath("chat_../admin")).toBeNull();
    expect(getStartParamPath(null)).toBeNull();
  });
});
