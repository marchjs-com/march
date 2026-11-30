`definePageTransition(name, frames)` rotaların `meta.transition` içinde kullanabileceği yeni bir sayfa geçişi türü ekler. Sayfa geçişi,
router sayfaları değiştirirken eski sayfayı çıkarır, yeni sayfayı getirir. Yerleşik olanlar `"fade"`, `"slide"`, `"scale"` ve
`"none"`dır; bu fonksiyon kendinizinkini eklemenizi sağlar (hazır `circle`, `cube` ve benzerleri de bununla kaydedilir).

## Ne zaman kullanılır

- Rota değişimleri için kendi efektiniz (aşağıdan kayma, çevirme, yakınlaşma): **definePageTransition**.
- Hazır varyantlardan biri (`circle`, `cube`, `wipe`, `blinds`, ...): bunu sizin yerinize çağıran `usePageTransitions(circle)`.
- Bir sayfa içinde giren ve çıkan öğeler: **defineTransition** (`transition:` yönergesi).

## Nasıl çalışır

`frames`, motorun bir geçişin her tarafı için çağırdığı `(side, dir, rtl, distance) => Keyframe[]` fonksiyonudur:

- `side`: ayrılan sayfa için `"out"`, gelen sayfa için `"in"`.
- `dir`: `"forward"` ya da `"back"` (tarayıcı geçmişi yönü). Geri gidişin nasıl görüneceğine karelerinizle siz karar verirsiniz;
  genelde tersi seçilir.
- `rtl`: sağdan-sola belgelerde true. Yatay hareketleri mümkünse aynalayın.
- `distance`: rotanın (ya da `pageTransitions()` seçeneklerinin) istediği piksel mesafesi; varsayılan 32.

O tarafın anahtar karelerini (`[başlangıç, bitiş]`), hiçbir şey için `[]` döndürün. Bunlar motor animasyonları olarak oynar; yani küresel
hız, "hepsini durdur" ve azaltılmış hareket uygulanır (azaltılmış harekette geçiş anlıktır). Kaydedildikten sonra ad, bir rotanın
`meta.transition` değerinde geçerlidir: metin (`"drop"`), nesne (`{ type: "drop", duration: 500 }`) ya da parametrelerin
fonksiyonu olarak. Sayfa geçişleri açık olmalıdır: başlangıçta bir kez `pageTransitions()` çağırın.

## Örnek

```ts
import { definePageTransition, pageTransitions } from "march/motion";

// A page that drops in from above while the old one sinks away
definePageTransition("drop", (side, dir, _rtl, distance) => {
  const up = dir === "back" ? 1 : -1;
  return side === "in"
    ? [{ opacity: 0, transform: `translateY(${up * distance * 2}px)` }, { opacity: 1, transform: "none" }]
    : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateY(${-up * distance}px)` }];
});

pageTransitions({ type: "fade" });

const routes = [
  { path: "/", component: Home },
  { path: "/account", component: Account, meta: { transition: { type: "drop", duration: 420 } } },
];
```

## Sık yapılan hatalar

- `pageTransitions()`'ı çağırmamak: kayıtlı adlar yalnızca sayfa geçişleri açıkken kullanılır.
- `dir`'i yok sayan kareler: geri gidiş ileri gidişle aynı görünür; bu yanlış hissettirir.
- Karelerde yerleşim özelliklerini (`left`, `height`) animasyonlamak; `transform`, `opacity`, `clip-path`, `filter` kullanın.
- Aynı adı iki kez kaydetmek: ikincisi birincisini sessizce değiştirir.
