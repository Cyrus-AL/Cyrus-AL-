export default async (req) => {
  const json = (data, status = 200) => new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "روش درخواست پشتیبانی نمی‌شود." }), {
      status: 405,
      headers: { "Content-Type": "application/json; charset=utf-8", "Allow": "POST" }
    });
  }

  const apiKey = Netlify.env.get("OPENAI_API_KEY");
  if (!apiKey) return json({ error: "کلید هوش مصنوعی روی میزبان تنظیم نشده است." }, 503);

  try {
    const rawBody = await req.text();
    if (rawBody.length > 100000) return json({ error: "حجم پیام‌ها بیش از حد مجاز است." }, 413);

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return json({ error: "قالب درخواست معتبر نیست." }, 400);
    }

    const messages = Array.isArray(body.messages) ? body.messages : [];
    const safeMessages = messages
      .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .slice(-20)
      .map(m => ({ role: m.role, content: m.content.slice(0, 6000) }));

    if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== "user") {
      return json({ error: "پیام معتبر دریافت نشد." }, 400);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 50000);
    let upstream;
    try {
      upstream = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          messages: [
            {
              role: "system",
              content: "تو سایروس AL، دستیار هوشمند فارسی‌زبان ابوذر هستی. پاسخ‌ها را روشن، مفید و به زبان فارسی بده. ادعای انجام کار یا دسترسی‌ای که واقعاً نداری نکن."
            },
            ...safeMessages
          ],
          temperature: 0.7
        })
      });
    } finally {
      clearTimeout(timeout);
    }

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const status = upstream.status === 429 ? 429 : 502;
      return json({
        error: upstream.status === 429
          ? "سرویس هوش مصنوعی فعلاً درخواست‌های زیادی دریافت کرده است؛ کمی بعد دوباره تلاش کن."
          : "ارتباط با سرویس هوش مصنوعی ناموفق بود. تنظیمات کلید و دسترسی سرویس باید بررسی شود."
      }, status);
    }

    const reply = result?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      return json({ error: "پاسخ خالی از سرویس دریافت شد." }, 502);
    }
    return json({ reply });
  } catch (error) {
    if (error?.name === "AbortError") {
      return json({ error: "پاسخ‌گویی بیش از حد طول کشید؛ دوباره تلاش کن." }, 504);
    }
    return json({ error: "خطای داخلی هنگام پردازش پیام رخ داد." }, 500);
  }
};