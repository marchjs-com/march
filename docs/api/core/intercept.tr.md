`intercept`, **adı belli bir bileşenin** aldığını ve yaptığını (prop'larını, geri çağrılarını ve çıktısını) bileşeni
düzenlemeden ve sarmalayıcı bileşen yazmadan değiştirir. "Her Button varsayılan küçük olsun", "bu onClick çalışmadan
önce sor" ya da "her Card'ı bir çerçeveye al" gibi kurallar için araçtır.

## Ne zaman kullanılır

- Tek bir bileşenin ya da listenin varsayılanlarını değiştirmek veya değer zorlamak:
  `intercept(Button, { name, props: (p) => … })`.
- Geri çağrıları sarmak ya da engellemek: `on` alanı.
- Çizilen çıktıyı sarmak, süslemek ya da değiştirmek: `render` alanı.
- Çok sayıda bileşene yalnız yeni prop eklemek ya da çizildikten sonra kod çalıştırmak: `extend` daha hafif araçtır ve
  `"*"` kabul eder. `intercept` yalnız adlı bileşenleri, `{ test }` ya da yol (`partOf`, `inside`) hedeflerini alır;
  `"*"` almaz.

## Nasıl çalışır

`intercept(target, def)`, `extend` gibi bir eklenti kaydeder (tüm alanlar için `defineExtension`'a bak), ama `on`,
`render` ve props fonksiyonuna izin verir. Bir örnek boru hattından şu sırayla geçer:

1. **Props fonksiyonu** `(p, ctx) => changes`. `p` örneğin prop'larının canlı bir görünümüdür; `p.size` okumak izlenir.
   Döndürdüğün değerler prop'ların üzerine eklenir ve önceliklidir; döndürmediklerin örneğin verdiği gibi kalır.
   Fonksiyon okuduğu şeyler değişince yeniden çalışır, bileşen yine canlı prop alır (bileşen yeniden çağrılmaz, yalnız
   bağlamalar güncellenir). Dinleyiciler, `ref`, `bind:` ve children bir kez okunur.
2. **`on` sarmalayıcıları**: `{ onClick: (next, event, props) => … }`. `next()` özgün işleyiciyi çalıştırır (başka bir
   argüman vermezsen aynı argümanlarla); çağırmazsan işleyici engellenir. Sonra da çağırabilirsin (`confirm`'den sonra).
3. **`render`** `(next, p, ctx) => …`: `next()` bileşeni çizer ve çıktısını döndürür; onu döndürebilir, sarabilir ya da
   tamamen başka bir şey döndürebilirsin.
4. **`setup`**, çıktı oluştuktan sonra.

Aynı bileşende birden çok kesici varsa küçük `order` daha dışta çalışır. Kesicinin kendisi hata fırlatırsa kaydedilir ve
atlanır; bileşen o yokmuş gibi çizilir. Bileşenin ya da özgün işleyicinin fırlattığı hata gizlenmez, her zamanki gibi
yukarı çıkar.

Kaydı kaldıran bir fonksiyon döndürür. Yalnız sonradan oluşturulan bileşenler etkilenir.

## Parametreler

- `target` — bir bileşen, bileşen listesi, `{ test: (component, info, path) => boolean }` ya da `inside(...)` /
  `partOf(...)` ile kurulan yol.
- `def` — eklenti tanımı (`{ name, props?, on?, render?, setup?, order? }`) ya da `defineExtension` çıktısı.

## Dönüş değeri

`() => void`: kesiciyi kayıttan çıkarır.

## Örnek

```tsx
import { intercept } from "march";
import { Button } from "march/ui";

intercept(Button, {
  name: "small-buttons",
  // default to "sm" unless the instance chose a size; stays live if the prop is a signal
  props: (p) => ({ size: p.size ?? "sm" }),
  on: {
    // ask first for destructive buttons, then call the original handler
    onClick: (next, event, p) => {
      if (p.variant === "danger" && !confirm("Are you sure?")) return;
      return next();
    },
  },
});

<Button variant="danger" on:click={() => removeProject()}>Delete</Button>;
```

## Sık yapılan hatalar

- Bunun yerine `SmallButton` bileşeni yazmak: yalnız yeni adı kullanan yerleri değiştirir ve sarmalayıcılar üst üste binmez.
- `on` ya da `render` içinde `next()` sonucunu döndürmeyi unutmak: özgün sonuç kaybolur.
- `"*"` vermek: hata fırlatır. Prop ve `setup` için `extend("*", …)`, ya da bir `{ test }` hedefi kullan.
- Props fonksiyonundan yalnız sonraki çalışmalarda ortaya çıkan bir prop adı beklemek; onu örnekte ver ya da ilk
  çalışmada döndür.
