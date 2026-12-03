`CAPTION_DEFAULTS`, izleyicinin başladığı altyazı görünümüdür: %75 saydamlıkta siyah bir kutu üstünde beyaz sans yazı, kenar yok, görüntünün altında. Dondurulmuş bir `CaptionPrefs` nesnesidir: `{ font: "sans", size: 1, color: "#ffffff", background: "#000000", opacity: 0.75, edge: "none", position: "bottom" }`.

## Ne zaman kullanılır

- Standart görünümü göstermek ya da onunla karşılaştırmak istediğinizde: kendi ayar panelinizdeki "Sıfırla" düğmesi `{ ...CAPTION_DEFAULTS }` yazar.
- Kendi altyazı ayarlarınızı kuruyorsanız ve her zaman geçerli bir başlangıç değeri gerekiyorsa.
- İzleyicinin şu anki görünümü için değil: onun için `captionPrefs()` okunur. Varsayılanlar hiç değişmez.

## Nasıl çalışır

Hiçbir şey kayıtlı değilse `captionPrefs()` bu nesnenin bir kopyasıyla başlar, `cleanPrefs()` de eksik ya da geçersiz her alanı bundan doldurur. Nesne dondurulmuştur (`Readonly<CaptionPrefs>`), bu yüzden güvenle paylaşılır; bir şeyi değiştirmeden önce yeni bir nesneye yayın.

## Örnek

```tsx
import { CAPTION_DEFAULTS, captionPrefs } from "march/player";

const prefs = captionPrefs(); // the saved look, a signal
const reset = () => prefs.set({ ...CAPTION_DEFAULTS }); // a "Reset" button
const bigger = { ...CAPTION_DEFAULTS, size: 1.5, edge: "outline" as const };
```

## Sık yapılan hatalar

- Ona atama yapmak (`CAPTION_DEFAULTS.size = 1.5`): dondurulmuştur. Bunun yerine yeni bir nesneye yayın.
- Nesnenin kendisini bir sinyale yazıp sonra değiştirmek; her zaman kopyasını saklayın.
