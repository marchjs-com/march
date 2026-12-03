`rollLines(lines, message, max?)`, bir canlı altyazı iletisini ekrandaki birkaç satıra katar. Konuşma tanıyıcılar büyümeye devam eden ara metinler ve sonra son bir sürüm gönderir; bu işlev ara metin için açık satırı değiştirir, son metin için kapatır ve yalnız son `max` satırı tutar.

## Ne zaman kullanılır

- Bir konuşmadan metne yuvasından ya da akışından canlı altyazı; `CaptionOverlay` bunu `connectLive()` ile kullanır.
- Bir satırın son haline gelmeden yeniden yazıldığı her kayan alt yazı.
- Kayıtlı ipuçları için değil: onlar `CueTrack`'tir.

## Parametreler

- `lines`: şu anki `LiveLine[]` (`[]` ile başlayın).
- `message`: bir `LiveCue` (`{ text, final?, id?, speaker?, lang? }`) ya da son satır sayılan düz metin. `transcript` ve `isFinal` / `is_final` taşıyan nesneler de kabul edilir. Boş ya da geçersiz ileti `lines` değerini değiştirmeden döndürür.
- `max`: tutulacak satır sayısı, varsayılan 3 (en az 1).

## Dönüş değeri

Yeni bir `LiveLine[]` (`{ key, id, text, final, speaker, lang }`). `id` varsa o kimlikli satır değiştirilir, yoksa son satır kesinleşmediği sürece o değiştirilir; aksi halde ileti yeni satırdır. İleti söylemiyorsa `final` varsayılan olarak true'dur. Bir satır yeniden yazılırken `key` aynı kalır; listeler onu yerinde canlandırabilir.

## Örnek

```tsx
import { type LiveLine } from "march/ui";
import { rollLines } from "march/player";

let lines: LiveLine[] = [];

lines = rollLines(lines, { text: "merhaba dü", final: false }); // one open line
lines = rollLines(lines, { text: "merhaba dünya", final: false }); // the same line, rewritten
lines = rollLines(lines, { text: "Merhaba dünya.", final: true }); // closes it
lines = rollLines(lines, "Yeni cümle."); // a plain string is a final new line
```

## Sık yapılan hatalar

- Ara metinleri `final: false` olmadan göndermek: ileti aksini söylemedikçe kesindir; her ara metin ayrı satır olur.
- Dönen diziyi değiştirmek: her zaman son sonucu geri verin.
