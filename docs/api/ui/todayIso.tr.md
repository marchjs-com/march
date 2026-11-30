`todayIso()` bugünün tarihini, ziyaretçinin yerel takvimiyle `"2026-11-30"` (yıl-ay-gün) biçiminde düz metin olarak döndürür.
March'ın tarih girdileri, zamanlayıcı, Gantt grafiği ve tablolar tarihleri bu ISO biçiminde saklar; "bugün" için
kullanılacak değer budur: varsayılan tarih, `min`, vurgu.

## Ne zaman kullanılır

- Tarih alanı bugünle başlamalı ya da önceki günlere izin vermemeli: `initial={{ due: todayIso() }}`, `min: todayIso()`.
- Saklanan tarihi bugünle karşılaştırmak: ISO tarihler metin gibi sıralanır; `item.due < todayIso()` "gecikmiş" demektir.
- Bugünden ilerlemek: `addDays(todayIso(), 7)` ve aynı modüldeki kardeşleri (`addMonths`, `startOfWeek`, `diffDays`).
- Saati olan an: `Date` ya da `DateTimeInput`'un `"YYYY-MM-DDTHH:mm"` değerini kullanın; `todayIso`'da saat yoktur.

## Nasıl çalışır

Bir `new Date()` oluşturur ve metni **yerel** yıl, ay ve günden (`getFullYear`, `getMonth`, `getDate`) sıfır dolgulu kurar:
`isoOf(y, m, d)`. Argüman almaz, durumu yoktur. Her çağrı saati yeniden okur; bu yüzden reaktif değildir: gece yarısı
kendiliğinden değişmez.

"Yerel" olması önemlidir. `new Date().toISOString().slice(0, 10)` **UTC** tarihidir; İstanbul'da (UTC+3) 23:30'da şimdiden
yarını söyler, New York'ta 01:00'de hâlâ dünü söyler. `todayIso()` ziyaretçinin duvar saatindeki tarihi verir; insanın
"bugün" dediği budur. Modülün diğer yardımcıları ISO metinleri üzerinde yalnızca aritmetik için UTC'de çalışır (yaz saati
değişimi bir günü kaydırmasın diye).

## Dönüş değeri

`"YYYY-MM-DD"` biçiminde ISO tarih metni.

## Örnek

```tsx
import { todayIso, Form } from "march/ui";

const Task = {
  title: { type: "text", required: true },
  // cannot be set in the past
  due: { type: "date", min: todayIso(), required: true },
};

export function NewTask(props: { save: (t: { title: string; due: string }) => Promise<void> }) {
  return <Form schema={Task} initial={{ due: todayIso() }} onSubmit={props.save} submitLabel="Add task" />;
}

// "overdue" check against a stored ISO date: call todayIso() where you need it
export const isOverdue = (due: string) => due < todayIso();
```

## Sık yapılan hatalar

- "Bugün" için `toISOString().slice(0, 10)` kullanmak: UTC tarihidir; dünyanın çoğunda gece yarısı civarında yanlıştır.
- Gece yarısını aşan açık bir sayfa için modül düzeyinde bir kez hesaplamak: ihtiyaç duyduğunuz yerde çağırın.
- `new Date("2026-11-30")` ile ayrıştırmak: UTC gece yarısıdır; aynı modülün yardımcılarını (`utcDate(iso)` / `ymd(iso)`)
  kullanın ya da `formatIso` ile biçimleyin.
