`contrastAudit(colors)` bir taslağın tek bir modunun (`draft.light` ya da `draft.dark`) okunabilirliğini WCAG'a göre
denetler ve her renk çifti için bir `ContrastCheck` döndürür: ölçülen oran, gereken en düşük oran, geçti bilgisi ve
geçmediyse hazır bir `fix`. `ThemeEditor`'ın Colors sekmesi bunu kontrast özeti olarak gösterir.

## Ne zaman kullanılır

- Bir temayı yayınlamadan önce, bir testte ya da kendi tema aracında doğrulamak: **contrastAudit**.
- Yalnız iki renk için tek bir sayı gerekiyorsa: `march/theme`'den `contrast(a, b)`.
- Bir rengi geçene kadar kaydırmak gerekiyorsa: `march/theme`'den `ensureContrast(fg, bg, min)`.

## Nasıl çalışır

On sabit çift ölçülür: `text`, `bg`, `surface` ve `raised` üzerinde (gövde metni, 4.5:1), `muted` `surface` üzerinde
(ikincil metin, 4.5:1), `onSolid` `solid` üzerinde (dolu düğmelerdeki metin, 4.5:1) ve `primary`, `success`, `warn`,
`danger`, `info` `surface` üzerinde (vurgu, odak halkası ve durum göstergeleri; metin dışı öğeler için WCAG 1.4.11'in
istediği 3:1). Renkler önce `#rrggbb` biçimine getirilir; ayrıştırılamayan değer oran 1 sayılır ve başarısız olur.

## Dönüş değeri

`ContrastCheck` dizisi:

- `id` — `"fg/bg"`, örn. `"muted/surface"`.
- `fg`, `bg` — iki `ColorRole`; `label` — çiftin ne için olduğu (İngilizce metin).
- `ratio` — iki ondalığa yuvarlanmış kontrast; `min` — gereken oran; `ok` — `ratio >= min`.
- `fix` — `ok` ise `null`. Değilse `{ key, color }`: ön plan, `min`'e ulaşana kadar siyaha ya da beyaza kaydırılır;
  buna rağmen ulaşılamıyorsa arka plan değiştirilir (`key` o zaman arka plan rolüdür).

## Örnek

```ts
import { contrastAudit, presetDraft } from "march/components/composite/theme-editor";

const draft = presetDraft("minimal");
for (const mode of ["light", "dark"] as const) {
  for (const c of contrastAudit(draft[mode]).filter((x) => !x.ok)) {
    console.warn(`${mode}: ${c.label} is ${c.ratio}:1, needs ${c.min}:1`, c.fix);
  }
}
```

## Sık yapılan hatalar

- Tüm taslağı denetlemeye çalışmak: tek bir modun renklerini ver ve iki modu da denetle.
- `fix`'i gözü kapalı uygulamak: yalnız `fix.key`'deki rengi değiştirir; o renk başka çiftlerde de kullanılıyor olabilir.
