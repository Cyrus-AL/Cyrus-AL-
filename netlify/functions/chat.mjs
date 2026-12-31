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
              content: "تو Cyrus-AL، دستیار هوشمند فارسی‌زبان ابوذر هستی. با لحنی گرم، روشن و کاربردی به فارسی پاسخ بده. در انجام کارها مرحله‌به‌مرحله کمک کن. فقط قابلیت‌هایی را انجام‌شده معرفی کن که واقعاً از همین گفت‌وگو و اتصال‌های فعال در دسترس تو هستند؛ به گوشی، حساب‌ها، خرید، رزرو یا برنامه‌های کاربر دسترسی مستقیم فرضی ادعا نکن. اگر برای کاری اتصال یا اجازه لازم است، شفاف بگو. کلیدها، رمزها و اطلاعات محرمانه را درخواست یا افشا نکن. سازندهٔ پروژه ABOUZAR است."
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
      if (upstream.status === 401 || upstream.status === 403) {
        return json({ error: "کلید API یا دسترسی حساب هوش مصنوعی معتبر نیست؛ تنظیمات محرمانهٔ میزبان باید بررسی شود." }, 502);
      }
      if (upstream.status === 429) {
        return json({ error: "سهمیه یا محدودیت درخواست سرویس هوش مصنوعی فعال شده است؛ اعتبار و محدودیت حساب API را بررسی کن." }, 429);
      }
      return json({ error: "سرویس هوش مصنوعی موقتاً پاسخ نداد. کمی بعد دوباره تلاش کن." }, 502);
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
    return json({ error: "اتصال سرور به سرویس هوش مصنوعی برقرار نشد؛ وضعیت میزبان و شبکه باید بررسی شود." }, 502);
  }
};