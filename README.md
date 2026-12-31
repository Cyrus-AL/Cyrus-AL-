# Cyrus-AL

رابط فارسی دستیار هوشمند سایروس AL.

## راه‌اندازی در Netlify

1. این مخزن را به‌عنوان سایت جدید در Netlify متصل کنید.
2. در Site configuration → Environment variables یک متغیر محرمانه با نام `OPENAI_API_KEY` بسازید.
3. مقدار کلید OpenAI را فقط در Netlify وارد کنید؛ آن را در GitHub یا کد مرورگر قرار ندهید.
4. پس از تنظیم متغیر، یک Deploy جدید اجرا کنید.

تابع چت در مسیر `/.netlify/functions/chat` اجرا می‌شود و کلید API را فقط از محیط سرور می‌خواند.
