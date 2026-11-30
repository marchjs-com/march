`parseBezier(v)` metin olarak yazılmış bir yumuşatma eğrisini okur ve dört cubic-bezier sayısını `[x1, y1, x2, y2]`
döndürür; eğri cubic-bezier değilse `null` döner. **EasingCurveEditor**'ın kullandığı çiftin okuma yarısıdır (yazan
`bezierCss`'tir). Kaydedilmiş bir eğriyi sayılara yüklemek, iki eğriyi karşılaştırmak ya da kullanıcının değerinin
eğri olarak düzenlenip düzenlenemeyeceğini anlamak için kullan.

## Parametreler

- `v` — dizgi olarak eğri. Kabul edilen biçimler:
  - Düz ondalık sayılarla `cubic-bezier(a, b, c, d)` (baştaki sıfır isteğe bağlı, eksi değerler olur, boşluklar
    serbest).
  - `EASING_PRESETS` içindeki bir ad (`"linear"`, `"ease"`, `"in"`, `"out"`, `"in-out"`, `"expo"`, `"easeOutQuart"`,
    `"back"`).
  - Hareket motorunun bildiği ve CSS biçimi cubic-bezier olan başka bir ad: yerleşik `"ease-in"`, `"ease-out"`,
    `"ease-in-out"`, `"easeOutCubic"` gibi eski takma adlar, `"--m-ease-out"` / `"var(--m-ease-out)"` belirteç
    biçimleri ve `defineEasing` ile kaydettiğin eğriler (`name` verilmiş bir EasingCurveEditor'ınkiler dahil).

## Dönüş değeri

Yeni bir `Bezier` dizisi `[x1, y1, x2, y2]`. x1 ve x2 0–1 arasına çekilir (CSS bu aralığın dışında zamana izin vermez);
y1 ve y2 yazıldığı gibi döner, `1.56` gibi bir aşma korunur. Sonuç taze bir kopyadır, değiştirmek güvenlidir.
Cubic-bezier olmayan biçimlerde `null`: `steps(4)`, `spring(…)`, `bounce(…)`, `linear(…)` nokta listeleri ve
eşleşmeyen her metin.

## Örnek

```ts
import { parseBezier, bezierCss } from "march/ui";

parseBezier("cubic-bezier(0.34, 1.56, 0.64, 1)"); // [0.34, 1.56, 0.64, 1]
parseBezier("expo");                               // [0.16, 1, 0.3, 1]
parseBezier("cubic-bezier(1.5, 0, -1, 1)");        // [1, 0, 0, 1]   x clamped
parseBezier("steps(4)");                           // null

// normalise any stored easing before saving it, keeping what cannot be edited as is
function normalise(easing: string): string {
  const b = parseBezier(easing);
  return b ? bezierCss(b) : easing;
}
```

## Sık yapılan hatalar

- Adlardaki yazım hatalarını `null`'ın yakalayacağına güvenmek: motorun bilmediği bir ad şu an motorun yedek eğrisine
  (`"out"`) çözülür; `parseBezier("fooo")` `null` değil `[0.33, 1, 0.68, 1]` döndürür. Önemliyse adları kendi
  listene (ya da `EASING_PRESETS`'e) göre denetle.
- Denetlenmemiş kullanıcı girdisi vermek: kalıp her rakam ve nokta dizisini kabul eder; `1.2.3` gibi bozuk bir sayı
  reddedilmez, dizide `NaN` olarak döner. Serbest metni önce doğrula (her değerde `Number.isFinite`).
- y'nin sınırlanmasını beklemek: aşma CSS'te geçerlidir ve korunur; düzenleyici y'yi yalnızca kullanıcı düzenlerken
  −0.6–1.6 arasında tutar.
