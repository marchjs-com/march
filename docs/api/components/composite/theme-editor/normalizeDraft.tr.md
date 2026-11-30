`normalizeDraft(value, base?)` kalitesi belirsiz tema verisi için kapı bekçisidir: bir dosyadan gelen JSON, eski bir
kayıtlı taslak, ağdan gelen bir nesne. Editöre ve `draftToTheme`'e güvenle verilebilecek eksiksiz bir `ThemeDraft`
döndürür; değer hiç taslak değilse `null`. `decodeDraft`, `importTheme`, editörün kayıtlı taslağı yüklemesi ve
`bind:value` girdisi hep buradan geçer.

## Ne zaman kullanılır

- Depolamadan ya da sunucudan taslak yüklemek: **normalizeDraft**.
- Nesne değil metin: önce **importTheme** onu ayrıştırır, sonra bunu çağırır.
- Sıfırdan yeni bir taslak: **draftFromColor** ya da **presetCopy**.

## Nasıl çalışır

Değer, nesne olan `light` ve `dark` üyeleri bulunan bir nesne olmalıdır; değilse `null`. Geri kalan her şey onarılır:

- `name` varsayılan `"My theme"`; `id` yalnız kebab-case ise (`^[a-z][a-z0-9-]*$`) korunur, değilse addan `slug` ile
  üretilir. `description` ve `base` yalnız metinse, `multicolor` yalnız `true` ise korunur.
- Renkler: 14 rolün her biri boş olmayan bir metinse korunur, değilse `base`'ten alınır. `cat` yalnız tam 8, `glow`
  tam 4 öğeyse, `brand` girdileri metin bir `color` taşıyorsa korunur. Renk metinleri ayrıştırılmaz, doğrulanmaz.
- Sayılar sıkıştırılır: yazı `base` 10–24, `ratio` 1–1.7, `leading` 1–2.2, ağırlıklar 100–900; biçim `radius` 0–40,
  `spread` 0–2, `space` 2–8, `shadow` 0–3, `border` 0–4; stil `glow` 0–1, `tracking` -0.08–0.2, `iconStroke` 0.75–3;
  hareket süreleri 0–2000 ms (`slow` 3000). Eksik ya da sayı olmayan değer varsayılanı alır.
- Seçim alanları (`density`, `surface`, `shadowKind`, `accent`) bilinmiyorsa sırasıyla `"normal"`, `"soft"`, `"soft"`,
  `"solid"` olur. Yazı tipleri ve easing'ler boş olmayan metin olmalıdır.

## Parametreler

- `value` — herhangi bir şey.
- `base` — eksik renk, yazı tipi ve yarıçapı sağlayan taslak. Varsayılan: `draftFromColor("#f2801f")`.

## Dönüş değeri

Bir `ThemeDraft` ya da `null`.

## Örnek

```ts
import { normalizeDraft, draftToTheme } from "march/components/composite/theme-editor";

const raw = JSON.parse(localStorage.getItem("theme") ?? "null");
const draft = normalizeDraft(raw);
if (draft) document.title = draftToTheme(draft).name; // safe: the draft is complete and in range
```

## Sık yapılan hatalar

- Renklerin denetleneceğini beklemek: `"banana"` `"banana"` kalır; kalite için `contrastAudit`, geçerlilik için başka bir şey çalıştır.
- Bir `ThemeDef` vermek (`light`/`dark` vardır ama alanlar farklıdır): `importTheme` ya da `draftFromTheme` kullan.
