`FEED_LEAVE`, `LiveFeed`'in hazır çıkış animasyonları tablosudur: en eski öğeyi daha yeni bir öğe akıştan ittiğinde yaptığı
hareket. Her anahtar bir hazır ayar adıdır (`blur`, `fade`, `shrink`, `fall`, `slide`, `dissolve`, `fold`); her değer o
hareketin keyframe'lerini, süresini ve easing'ini döndüren bir işlevdir. Uygulamada bir `LiveFeed`'e `leave="fall"` yazarak
seçersiniz; tablo, bir ayarı okumanız, yeniden kullanmanız ya da ondan kendi hareketinizi kurmanız için dışa aktarılır.

## Ne zaman kullanılır

- En eski öğenin nasıl ayrılacağını seçmek: adı verin, `<LiveFeed leave="shrink" />`.
- Çıkış animasyonu olmasın, öğe yalnızca kaybolsun: `leave="none"`.
- Kendi hareketiniz: `leave`'e bir `FeedMotion` nesnesi verin (`{ keyframes, duration?, easing? }`).
- Öğelerin nasıl geldiği için `FEED_ENTER`'a bakın.

## Nasıl çalışır

Her hazır ayar `(ctx) => FeedMotion` biçimindedir; bağlam `{ wall, rtl }`'dir (kart duvarı görünümü, sağdan sola yazı).
Yalnız `fall` ve `slide` `rtl` kullanır: `slide` metnin bitiş tarafına doğru çıkar, `fall` o tarafa doğru devrilir; ikisi
de aynalanır. Sonuç `keyframes`
(yalnız `opacity`, `transform` ve `filter`), bir süre (360 ile 620 ms arası) ve bir easing taşır. Akış bir çıkış hareketi
oynatırken önce ayrılan öğeyi bulunduğu konumda akıştan çıkarır; böylece öğe solarken liste boyutunu korur ve diğerleri
zıplamaz; animasyon bitince öğe kaldırılır ve kapsamı serbest bırakılır.

Hazır ayarlar: `blur` (bulanıklığa küçülür, varsayılan), `fade`, `shrink` (%30'a), `fall` (devrilir ve düşer), `slide`
(yana kayarak çıkar), `dissolve` (büyür ve ışığa dağılır), `fold` (üst kenarı etrafında katlanıp kaybolur).

## Örnek

```tsx
import { LiveFeed, FEED_LEAVE } from "march/landing";

// 1. the normal way: a name
const feed = <LiveFeed leave="dissolve" max={6} next={() => nextEvent()} />;

// 2. read a preset (here for a right-to-left page)
const fall = FEED_LEAVE.fall({ wall: false, rtl: true });
console.log(fall.duration, Object.keys(fall.keyframes)); // 560, ["opacity", "transform"]

// 3. your own: it only needs keyframes
const own = <LiveFeed leave={{ keyframes: { opacity: [1, 0] }, duration: 200 }} />;
```

## Sık yapılan hatalar

- Uzun bir çıkış hareketinin sonraki öğeyi geciktirmesini beklemek: yeni öğeler kendi takvimlerinde gelir; yavaş bir çıkış
  onlarla üst üste biner. Çıkışları kısa tutun.
- Tabloda olmayan bir ad vermek: LiveFeed `blur`'a döner.
- Yerleşim özelliklerini animasyonlamak: kaldırılan öğeyi yeniden boyutlandırırlar; `opacity`, `transform` ve `filter`
  kullanın.
