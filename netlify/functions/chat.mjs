export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "روش درخواست پشتیبانی نمی‌شود." }), {
      status: 405, headers: { "Content-Type": "application/json; charset=utf-8", "Allow": "POST" }
    });
  }
  const apiKey = Netlify.env.get("OPENAI_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "کلید هوش مصنوعی روی میزبان تنظیم نشده است." }), {
      status: 503, headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }
  try {
    const body = await req.json();
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const safeMessages = messages
      .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .slice(-20)
      .map(m => ({ role: m.role, content: m.content.slice(0, 6000) }));
    if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== "user") {
      return new Response(JSON.stringify({ error: "پیام معتبر دریافت نشد." }), {
        status: 400, headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    }
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [
          { role: "system", content: "تو سایروس AL، دستیار هوشمند فارسی‌زبان ابوذر هستی. پاسخ‌ها را روشن، مفید و به زبان فارسی بده. ادعای انجام کار یا دسترسی‌ای که واقعاً نداری نکن." },
          ...safeMessages
        ],
        temperature: 0.7
      })
    });
    const result = await upstream.json();
    if (!upstream.ok) {
      return new Response(JSON.stringify({ error: result?.error?.message || "سرویس هوش مصنوعی پاسخ نداد." }), {
        status: upstream.status, headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    }
    const reply = result?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) throw new Error("پاسخ خالی از سرویس دریافت شد.");
    return new Response(JSON.stringify({ reply }), {
      status: 200, headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message || "خطای داخلی سرور." }), {
      status: 500, headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }
};