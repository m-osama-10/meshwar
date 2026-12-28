-- ============================================================
-- Meshwar — Reference seed data (idempotent).
-- Roles, colors, sizes, Egyptian shipping rates, store settings,
-- homepage sections, legal pages, welcome coupon.
-- ============================================================

INSERT INTO roles (id, label) VALUES
  ('customer', 'Customer'), ('admin', 'Administrator'), ('superadmin', 'Super Administrator')
ON CONFLICT (id) DO NOTHING;

INSERT INTO colors (slug, name_en, name_ar, hex) VALUES
  ('black',      'Black',       'أسود',      '#1a1a1a'),
  ('white',      'White',       'أبيض',      '#ffffff'),
  ('beige',      'Beige',       'بيج',       '#d8c3a5'),
  ('navy',       'Navy',        'كحلي',      '#1f2a44'),
  ('olive',      'Olive',       'زيتي',      '#6b7150'),
  ('terracotta', 'Terracotta',  'طيني',      '#c96f4a'),
  ('grey',       'Grey',        'رمادي',     '#9a9ba1'),
  ('light-blue', 'Light Blue',  'أزرق فاتح', '#a8c4dd'),
  ('burgundy',   'Burgundy',    'عنابي',     '#6e2639')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO sizes (slug, name_en, name_ar, sort_order, group_name) VALUES
  ('xs', 'XS', 'XS', 1, 'adult'),
  ('s',  'S',  'S',  2, 'adult'),
  ('m',  'M',  'M',  3, 'adult'),
  ('l',  'L',  'L',  4, 'adult'),
  ('xl', 'XL', 'XL', 5, 'adult'),
  ('xxl','XXL','XXL',6, 'adult'),
  ('2y-3y',   '2-3Y',   'سنتان-3 سنوات',  1, 'kids'),
  ('4y-5y',   '4-5Y',   '4-5 سنوات',      2, 'kids'),
  ('6y-7y',   '6-7Y',   '6-7 سنوات',      3, 'kids'),
  ('8y-9y',   '8-9Y',   '8-9 سنوات',      4, 'kids'),
  ('10y-11y', '10-11Y', '10-11 سنة',      5, 'kids')
ON CONFLICT (slug) DO NOTHING;

-- Egyptian governorate shipping rates (fees in EGP)
INSERT INTO shipping_rates (governorate, fee, free_threshold, cod_fee, est_days_min, est_days_max, is_enabled, sort_order) VALUES
  ('cairo', 45, 1500, 10, 1, 2, true, 1),
  ('giza', 45, 1500, 10, 1, 2, true, 2),
  ('qalyubia', 50, 1500, 10, 2, 3, true, 3),
  ('alexandria', 55, 2000, 10, 2, 4, true, 4),
  ('port_said', 65, 2000, 10, 3, 5, true, 5),
  ('suez', 65, 2000, 10, 3, 5, true, 6),
  ('ismailia', 65, 2000, 10, 3, 5, true, 7),
  ('damietta', 65, 2000, 10, 3, 5, true, 8),
  ('dakahlia', 60, 2000, 10, 2, 4, true, 9),
  ('sharqia', 55, 2000, 10, 2, 4, true, 10),
  ('monufia', 55, 2000, 10, 2, 4, true, 11),
  ('gharbia', 60, 2000, 10, 2, 4, true, 12),
  ('beheira', 60, 2000, 10, 3, 5, true, 13),
  ('kafr_el_sheikh', 65, 2000, 10, 3, 5, true, 14),
  ('fayoum', 65, 2500, 10, 3, 5, true, 15),
  ('beni_suef', 65, 2500, 10, 3, 5, true, 16),
  ('minya', 70, 2500, 10, 3, 6, true, 17),
  ('asyut', 70, 2500, 10, 4, 6, true, 18),
  ('sohag', 75, 2500, 10, 4, 6, true, 19),
  ('qena', 75, 2500, 10, 4, 7, true, 20),
  ('luxor', 80, 2500, 10, 4, 7, true, 21),
  ('aswan', 85, 2500, 10, 5, 7, true, 22),
  ('red_sea', 90, 3000, 10, 5, 8, true, 23),
  ('new_valley', 95, 3000, 10, 6, 9, false, 24),
  ('matrouh', 90, 3000, 10, 5, 8, true, 25),
  ('north_sinai', 95, 3000, 10, 6, 9, false, 26),
  ('south_sinai', 95, 3000, 10, 6, 9, true, 27)
ON CONFLICT (governorate) DO NOTHING;

-- Store settings (single row)
INSERT INTO store_settings (
  id, store_name_en, store_name_ar, slogan_en, slogan_ar,
  announcement_en, announcement_ar, announcement_enabled,
  support_email, support_phone, whatsapp, address,
  instagram_url, facebook_url, tiktok_url, instagram_handle, instagram_images,
  cod_enabled, card_enabled, default_free_threshold, cod_fee, default_locale
) VALUES (
  1, 'Meshwar', 'مَشوار', 'Outfits for Every Journey', 'لبس كل مشوار',
  'Free shipping on orders over 1,500 EGP', 'شحن مجاني للطلبات فوق 1,500 ج.م', true,
  'hello@meshwar.eg', '+20 10 1234 5678', '201012345678',
  '12 Zamalek Street, Cairo, Egypt',
  'https://instagram.com/meshwar.eg', 'https://facebook.com/meshwar.eg', 'https://tiktok.com/@meshwar.eg',
  'meshwar.eg', '{}',
  true, false, 1500, 10, 'ar'
) ON CONFLICT (id) DO NOTHING;

-- Homepage sections (order + enable are admin-editable)
INSERT INTO homepage_sections (key, is_enabled, sort_order, config) VALUES
  ('hero',                 true,  1, '{}'),
  ('new_arrivals',         true,  2, '{"limit": 8}'),
  ('featured_collections', true,  3, '{"limit": 3}'),
  ('promo',                true,  4, '{}'),
  ('best_sellers',         true,  5, '{"limit": 8}'),
  ('categories',           true,  6, '{}'),
  ('seasonal',             true,  7, '{"limit": 4}'),
  ('story',                true,  8, '{}'),
  ('testimonials',         true,  9, '{"items": [
      {"name": "Salma A.", "city": "Cairo", "text_en": "The fabric quality is unreal for the price. My third order this month.", "text_ar": "جودة الأقمشة فوق الخيال بالسعر ده. ده طلبي التالت الشهر ده.", "rating": 5},
      {"name": "Omar K.", "city": "Alexandria", "text_en": "Perfect fit, fast delivery, and the packaging feels like a gift.", "text_ar": "مقاس مثالي، توصيل سريع، والتغليف كأنه هدية.", "rating": 5},
      {"name": "Nada M.", "city": "Giza", "text_en": "Finally an Egyptian brand that nails minimal elegance. Loved it.", "text_ar": "أخيراً براند مصري بيجيب الأناقة البسيطة. حبيت.", "rating": 4}
  ]}'),
  ('instagram',            true, 10, '{}'),
  ('newsletter',           true, 11, '{}')
ON CONFLICT (key) DO NOTHING;

-- Legal / info pages (Arabic + English, markdown-lite)
INSERT INTO pages (slug, title_en, title_ar, body_en, body_ar, is_published) VALUES
('about', 'About Meshwar', 'عن مَشوار',
E'## Our Story\n\nMeshwar was born in Cairo in 2021 with one belief: **every day holds a journey, and every journey deserves an outfit that feels right**.\n\nWe design premium everyday pieces with honest fabrics, precise cuts and colors that belong to real life. From our atelier in Cairo to your door, every piece passes through careful hands.\n\n## What we promise\n\n- **Honest fabrics** — premium cotton, linen and knits that last\n- **Real fits** — cuts designed for real bodies, with a full size guide\n- **Close service** — real humans on WhatsApp and free exchanges within 14 days\n\n## لبس كل مشوار\n\nA Look That Feels Like You.',
E'## قصتنا\n\nوُلدت مَشوار في القاهرة عام 2021 بإيمان واحد: **كل يوم فيه مشوار، وكل مشوار يستاهل لبس يشبهه**.\n\nنجهّز قطعاً يومية بجودة عالية بخامات صادقة وقصات دقيقة وألوان من الحياة الحقيقية. من الأتيليه في القاهرة إلى باب بيتك، كل قطعة تمر بأيادٍ متقنة.\n\n## وعدنا لك\n\n- **أقمشة صادقة** — قطن وكتان وتريكو فاخر يدوم\n- **مقاسات حقيقية** — قصات مصممة للأجسام الحقيقية مع دليل مقاسات كامل\n- **خدمة قريبة** — بشر حقيقيين على واتساب واستبدال مجاني خلال 14 يوم\n\n## لبس كل مشوار\n\nA Look That Feels Like You.', true),
('faq', 'FAQ', 'الأسئلة الشائعة',
E'## Orders & Payment\n\n**Do I need an account to order?**\nNo — you can checkout as a guest.\n\n**What payment methods do you accept?**\nCash on Delivery across Egypt, and card payments (Visa/Mastercard/Meeza) via Paymob.\n\n## Shipping\n\n**How long does delivery take?**\n1–2 days for Greater Cairo, 2–7 days for other governorates.\n\n**Is there free shipping?**\nYes — free shipping on orders over 1,500 EGP in most governorates.\n\n## Returns\n\n**Can I exchange or return?**\nYes, within 14 days of delivery with tags intact. Contact us on WhatsApp and we will arrange it.',
E'## الطلبات والدفع\n\n**هل أحتاج حساب لأطلب؟**\nلا — يمكنك الشراء كزائر بدون حساب.\n\n**ما طرق الدفع المتاحة؟**\nالدفع عند الاستلام في كل مصر، والدفع بالبطاقة (فيزا/ماستركارد/ميزة) عبر Paymob.\n\n## الشحن\n\n**مدة التوصيل؟**\n1–2 يوم للقاهرة الكبرى، و2–7 أيام لبقية المحافظات.\n\n**في شحن مجاني؟**\nأيوه — شحن مجاني للطلبات فوق 1,500 ج.م في معظم المحافظات.\n\n## الاستبدال\n\n**أقدر أستبدل أو أرجّع؟**\nأيوه، خلال 14 يوم من الاستلام بشرط سلامة البرشوات. كلمنا على واتساب وهنرتب كل حاجة.', true),
('shipping-policy', 'Shipping Policy', 'سياسة الشحن',
E'## Delivery Coverage\n\nWe deliver to all 27 Egyptian governorates through our courier network.\n\n## Timing & Fees\n\n- Greater Cairo: 1–2 business days (45 EGP)\n- Delta & Canal: 2–5 business days (55–65 EGP)\n- Upper Egypt & Red Sea: 4–7 business days (70–95 EGP)\n- Free shipping above 1,500 EGP in most governorates\n\nOrders placed before 2pm are usually dispatched the same day. You will receive an SMS and email with tracking details.',
E'## مناطق التوصيل\n\nنوصل لجميع الـ27 محافظة عبر شبكة مناديبنا.\n\n## المدد والرسوم\n\n- القاهرة الكبرى: 1–2 يوم عمل (45 ج.م)\n- الدلتا والقناة: 2–5 أيام عمل (55–65 ج.م)\n- الصعيد والبحر الأحمر: 4–7 أيام عمل (70–95 ج.م)\n- شحن مجاني للطلبات فوق 1,500 ج.م في معظم المحافظات\n\nالطلبات قبل 2 ظهراً عادة بتشحن نفس اليوم. هيوصلك SMS وإيميل بتفاصيل التتبع.', true),
('returns', 'Returns & Exchanges', 'الاستبدال والإرجاع',
E'## 14 Days, No Questions\n\nYou can exchange or return any item within **14 days of delivery**, provided tags are intact and the piece is unworn.\n\n## How it works\n\n1. Message us on WhatsApp with your order number\n2. We arrange a courier pickup or drop-off\n3. Exchange ships free; refunds are processed to your card or as store credit\n\nItems marked "final sale" cannot be returned.',
E'## 14 يوم بدون أسئلة\n\nتقدر تستبدل أو ترجّع أي قطعة خلال **14 يوم من الاستلام** بشرط سلامة البرشوات وأن القطعة لم تُلبس.\n\n## إزاي بيحصل؟\n\n1. كلمنا على واتساب برقم الطلب\n2. بنرتب مندوب يستلم القطعة من عنوانك\n3. الاستبدال بيتشحن مجاناً؛ المبالغ تُسترد للبطاقة أو كرصيد في المتجر\n\nالقطع المحددة بـ"خصم نهائي" لا يمكن إرجاعها.', true),
('privacy', 'Privacy Policy', 'سياسة الخصوصية',
E'## What we collect\n\nWe collect only what we need to deliver your order: name, contact details, and address. Card data never touches our servers — payments are processed by Paymob (PCI-DSS certified).\n\n## How we use it\n\n- Order processing and delivery\n- Order updates by SMS/email\n- Optional marketing if you subscribe (you can unsubscribe anytime)\n\nWe never sell your data. You may request deletion of your account data anytime at hello@meshwar.eg.',
E'## ما نجمعه\n\nنجمع فقط ما نحتاجه لتوصيل طلبك: الاسم وبيانات التواصل والعنوان. بيانات البطاقة لا تلم سيرفراتنا إطلاقاً — الدفع يتم عبر Paymob (معتمد PCI-DSS).\n\n## كيف نستخدمه\n\n- معالجة الطلبات والتوصيل\n- تحديثات الطلب عبر SMS والإيميل\n- تسويق اختياري إذا اشتركت (وتقدر تلغي في أي وقت)\n\nنحن لا نبيع بياناتك أبداً. ويمكنك طلب حذف بيانات حسابك في أي وقت على hello@meshwar.eg.', true),
('terms', 'Terms & Conditions', 'الشروط والأحكام',
E'## General\n\nBy using Meshwar you agree to these terms. Prices are in Egyptian Pounds (EGP) and include VAT where applicable.\n\n## Orders\n\nWe reserve the right to cancel orders with pricing errors or stock issues, with full notice and refund.\n\n## Payments\n\nCash on Delivery is available across Egypt. Card payments are processed securely via Paymob; we never store card details.\n\n## Content\n\nAll photography and content belong to Meshwar and may not be reused commercially without permission.',
E'## عام\n\nباستخدامك موقع مشوار فأنت توافق على هذه الشروط. الأسعار بالجنيه المصري وتشمل ضريبة القيمة المضافة حيث تنطبق.\n\n## الطلبات\n\nنحتفظ بحق إلغاء الطلبات ذات أخطاء التسعير أو نفاد المخزون مع إشعار كامل واسترداد المبلغ.\n\n## الدفع\n\nالدفع عند الاستلام متاح في كل مصر. الدفع بالبطاقة يتم بأمان عبر Paymob؛ ولا نحفظ بيانات البطاقات إطلاقاً.\n\n## المحتوى\n\nجميع الصور والمحتوى ملك لمشوار ولا يجوز إعادة استخدامها تجارياً دون إذن.', true)
ON CONFLICT (slug) DO NOTHING;

-- Welcome coupon
INSERT INTO coupons (code, type, value, min_order_amount, applies_to, is_active)
VALUES ('WELCOME10', 'percent', 10, 500, 'all', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO coupons (code, type, value, min_order_amount, max_uses, max_uses_per_user, ends_at, applies_to, is_active)
VALUES ('SUMMER15', 'percent', 15, 1000, 500, 1, now() + interval '90 days', 'all', true)
ON CONFLICT (code) DO NOTHING;
