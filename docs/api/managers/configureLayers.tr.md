`configureLayers`, katman yöneticisinin iki davranışını ayarlar: Escape'in en üstteki katmanı kapatıp kapatmayacağını ve
kaydırma kilitliyken sayfanın genişliğini koruyup korumayacağını. Yönetici (`layer`), sayfanın üstünde yüzen her şeye
tek bakıştır: diyaloglar, çekmeceler, açılır pencereler, toast'lar. Hangi katmanın üstte olduğunu, hangilerinin modal
olduğunu, Escape'in hangi sırayla kapattığını bilir ve modal katman açıkken sayfa kaydırmasını kilitler.

## Ne zaman kullanılır

- Escape'i kendiniz yönetiyorsanız ve yöneticinin katman kapatmasını istemiyorsanız: `escape: false`.
- Diyalog açılınca sayfa yana kayıyorsa ve düzeniniz kaydırma çubuğu yerini zaten ayırıyorsa: `keepGutter: false`.
- Diğer her şey için (`layer.open()`, `layer.stack()`, `layer.lockScroll()`) yapılandırma gerekmez.

## Nasıl çalışır

`configureLayers(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır: Escape dinleyicisi kalkar,
`layer.open()` ile açılmış tüm katmanlar kapanır ve kaydırma kilidi bırakılır. Sonraki kullanım yeni bir örnek
oluşturur. `layer` güncel örneğe yönlendirir, içe aktardığınız nesne geçerli kalır. Uygulama başlarken yapılandırın.

`escape: true` iken yakalama aşamasında bir `keydown` dinleyicisi, `onEscape` işleyicisi olan en üstteki katmanı kapatır
(Dialog gibi başka bileşenlerce açılan katmanlar Escape'i kendileri yönetir). Bir basış bir katman kapatır. `toast`,
`fx` ve `drag` türündeki katmanlar Escape almaz.

## Parametreler

- `config.escape` — `true` (varsayılan): Escape en üstteki kapatılabilir katmanı kapatır. `false`: dinleyici yok;
  yine de `layer.escape()` çağırabilirsiniz.
- `config.keepGutter` — `true` (varsayılan): kaydırma kilitliyken kalkan kaydırma çubuğunun genişliği `<html>`
  üzerine `padding-inline-end` olarak eklenir, sayfa zıplamaz. `false`: dolgu eklenmez.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureLayers, layer } from "march/managers";

// Our shell closes layers from its own key handler
configureLayers({ escape: false });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") layer.escape(); });
```

## Sık yapılan hatalar

- Katmanlar açıkken yeniden yapılandırmak: eski örnekle birlikte kapanırlar.
- `escape: false` ile bir Dialog'un Escape'te kapanmasının duracağını sanmak: diyaloğun kendi dinleyicisi vardır.
