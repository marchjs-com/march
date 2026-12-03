`isSoundCue(cue)`, bir ipucunun konuşma değil ses tarif edip etmediğini söyler: `[kapı çarpar]`, `(alkış)` ya da `kind` değeri `"sound"` olan ipucu. İşitme engelliler için altyazılar (SDH) bunlardan çok taşır; oynatıcı bunları biçimlemek ya da gizlemek isteyebilir.

## Ne zaman kullanılır

- Ses tariflerini `CaptionOverlay`'in yaptığı gibi italik ya da soluk renkle çizmek.
- "Ses tariflerini gizle" seçeneği ya da gerçek konuşmayı saymak.
- Yalnız müzik notası için değil: yalnız `♪` olan ipucu, `kind` değeri `"sound"` olmadıkça tanınmaz.

## Parametreler

- `cue`: bir `Cue`.

## Dönüş değeri

`cue.kind === "sound"` ise ya da ipucunda biçimli parça yoksa ve bütün metni tek bir parantezli ifadeyse (köşeli parantez, yuvarlak parantez ya da tam genişlik biçimleri; dışarıda bir şey yok) `true`. Aksi halde `false`.

## Örnek

```tsx
import { isSoundCue } from "march/player";

isSoundCue({ start: 0, end: 1, text: "[door slams]" }); // true
isSoundCue({ start: 0, end: 1, text: "(alkış)" }); // true
isSoundCue({ start: 0, end: 1, text: "Wait [laughs] what" }); // false
isSoundCue({ start: 0, end: 1, text: "♪", kind: "sound" }); // true

const speech = track.cues.filter((c) => !isSoundCue(c));
```

## Sık yapılan hatalar

- `"Bekle [güler] ne"` metninin sayılmasını beklemek: konuşma içindeki köşeli parantez satırın parçasıdır, sonuç `false`.
- Biçimli ipuçları için buna güvenmek: `spans` varsa yalnız `kind` belirler.
