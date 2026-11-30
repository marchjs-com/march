`sxValue(v)`, düz bir sabit nesne olmayan `sx` prop'unun (örneğin `sx={$layout}` ya da `sx={cond ? a : b}`) çevresine
**derleyicinin** sardığı küçük fonksiyondur. Prop'un taşıdığı şeyi sınıf dizesine çevirir: nesne `sx()`'ten geçer,
fonksiyon çağrılır ve sonucu çevrilir, dize olduğu gibi kullanılır. Normalde hiç yazmazsın; uygulamanın derlenmiş kodu
içe aktarabilsin diye dışa aktarılır. Uygulama kodunda `sx()` çağır ya da `sx` prop'unu yaz.

## Ne zaman kullanılır

- `.jsx` içinde hiçbir zaman: `sx={{ p: 2 }}` ya da `sx={$layout}` yaz, gereken yerde derleyici `sxValue`'yu kullanır.
- JSX `sx` prop'uyla aynı girdileri kabul etmesi gereken elle yazılmış `h()` kodu: `sxValue(props.sx)`.
- Sabit nesne derleme zamanında çözülür ve bunu hiç çağırmaz; kodda tek seferlik sınıf dizesi için `sx(obj)` kullan.

## Nasıl çalışır

Derleyici `sx={{ p: 2 }}`'yi derlerken sınıf adlarına çözer. Derleme zamanında çözemediği her şey için `sxValue`'yu
içe aktarır ve prop'u canlı bir bağlamaya sarar; böylece içerideki bir sinyal değişince sınıf listesi güncellenir.
Çözümleyici, `h()`'den ayrı olarak burada durur; dinamik `sx` kullanmayan uygulamalar onu taşımaz.

`sxValue(v)`:

1. `v` fonksiyonsa çağırır ve sonucu yeniden `sxValue`'dan geçirir (sinyal, nesne döndüren getter, hatta fonksiyon
   döndüren fonksiyon);
2. sonuç dizeyse olduğu gibi döndürür (`sx="m-p-2"` ya da hazır bir sınıf dizesi geçer);
3. değilse nesne (ya da `null`) sayar ve `sx(v)`'yi döndürür; bu, bilinmeyen anahtar ya da aralık dışı değerde **hata
   fırlatır**.

Çağrı bir bağlamada olduğundan içeride sinyal okumak sınıfları canlı yapar.

## Parametreler

- `v` (`unknown`): bir `sx` nesnesi, dize, `null` ya da bunlardan birini döndüren fonksiyon (sinyal / getter).

## Dönüş değeri

`string`: sınıf adları.

## Örnek

```tsx
import { sxValue, signal, h } from "march";

const $layout = signal<{ p: number; flex?: string }>({ p: 2 });

// what the compiler emits for <div sx={$layout}>, written by hand
const el = h("div", { class: () => sxValue($layout) }, "Hello");

$layout.set({ p: 4, flex: "col" });   // the class becomes "m-p-4 m-flex-col"

sxValue("m-p-1");          // "m-p-1" (strings pass through)
sxValue(() => ({ gap: 2 })); // "m-gap-2"
```

## Sık yapılan hatalar

- JSX'e yazmak: derleyici zaten yapar; `sx={$layout}` yeter.
- `sx()`'e doğrudan sinyal vermek: o fonksiyon düz nesne ister; fonksiyonları `sxValue` işler.
- Geçersiz belirteçlerin yok sayılmasını beklemek: `sx` gibi hata fırlatırlar.
