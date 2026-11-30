`dayGridKey(e, iso, firstDay, forward)` şu soruyu yanıtlar: "kişi şu güne odaklıyken şu tuşa bastı; odak hangi güne
geçmeli?" Bir ay ızgarasının klavye haritasıdır; `Calendar` ve Scheduler'ın ay görünümü ortak kullanır, böylece ikisi de
aynı davranır. Düz bir hesaptır: hiçbir şeyi taşımaz, DOM'a dokunmaz.

## Ne zaman kullanılır

- Kendi gün ızgaranızı (rezervasyon takvimi, günlerin ısı haritası) yapıyorsanız ve standart takvim klavye gezintisi istiyorsanız.
- Yalnız hazır bir takvim gerekiyorsa: zaten bunu kullanan `Calendar` ya da `DatePicker`'ı kullanın.
- Günler yerine liste ya da tablo içinde odak taşımak için: bu değil, başka bir yardımcı gerekir.

## Parametreler

- `e`: `key` ve isteğe bağlı `shiftKey` alanı olan her şey (bir `KeyboardEvent`).
- `iso`: o anda odakta olan gün, `"YYYY-MM-DD"` olarak.
- `firstDay`: haftanın ilk sütunu, `0` = Pazar … `6` = Cumartesi (`firstDayOf(locale)` ile alın).
- `forward`: sütunlar soldan sağa akıyorsa `1` (varsayılan); sağdan sola düzenlerde `-1`, sol ve sağ okların anlamını değiştirir.

## Dönüş değeri

Hedef gün ISO metni olarak; tuş bir gezinti tuşu değilse `null` (böylece yok sayabilir ve `preventDefault` çağırmazsınız).

| Tuş | Gittiği yer |
|---|---|
| ArrowLeft / ArrowRight | önceki / sonraki gün (`forward` -1 ise ters) |
| ArrowUp / ArrowDown | aynı hafta günü, önceki / sonraki hafta |
| Home / End | `iso`'yu içeren haftanın ilk / son günü, `firstDay`'e göre |
| PageUp / PageDown | bir ay geri / ileri (Shift: bir yıl); gün, kısa aya sığacak şekilde kısaltılır |

## Örnek

```tsx
import { dayGridKey, firstDayOf } from "march/ui";

let $focused = "2026-11-30";
const first = firstDayOf("tr");   // 1 = Monday

const onKeyDown = (e: KeyboardEvent) => {
  const next = dayGridKey(e, $focused, first);
  if (!next) return;              // not a navigation key
  e.preventDefault();
  $focused = next;                // then focus the cell for `next`
};
```

## Sık yapılan hatalar

- `null` denetiminden önce `e.preventDefault()` çağırmak: Tab'ı ve yazmayı engellersiniz.
- Pazartesi başlayan ızgara için Pazar başlangıçlı `firstDay` vermek: Home ve End satırın yanlış uçlarına gider.
- Sağdan sola dillerde `forward: -1` vermeyi unutmak; oklar ters yöne gider.
