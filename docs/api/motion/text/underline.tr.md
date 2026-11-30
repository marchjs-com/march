`underline(el, options?)` öğenin metninin her satırının altına ince bir çizgi çeker; çizgi satırın başından sonuna doğru
büyür. Metni değiştirmeden ve öğe eklemeden önemli bir ifadeyi vurgular.

## Ne zaman kullanılır

- Kendi kendine "yazılan" bir çizgiyle bir kelimeye ya da ifadeye dikkat çekmek: **underline**.
- Metnin arkasında fosforlu kalem bandı: `highlight`. Metnin üstünü çizen çizgi: `strike`.
- Metnin üzerinden geçip giden renk bandı: `gradientSweep`. Çizilip sonra dolan harf konturları: `strokeDraw`.
- Kalıcı, durağan bir alt çizgi için animasyon gerekmez: CSS `text-decoration` kullanın.

## Nasıl çalışır

Metin **satırlara** bölünür (kelimelerin nerede kaydığı ölçülerek bulunur). Her satıra tek renkli bir `linear-gradient`
`background-image` olarak verilir; altta durur (`background-position` `0% 100%`, sağdan sola metinde `100% 100%`),
tekrarsızdır ve motor `background-size`'ı `0% 0.08em`'den `100% 0.08em`'e canlandırır. Çizgi 0,08 em kalınlığındadır,
yazı boyutuyla ölçeklenir ve ek DOM düğümü gerektirmez.

- `color` (varsayılan `currentColor`, yani metin rengi) herhangi bir CSS rengidir; `var(--m-primary)` ifadesi de olur.
- Varsayılanlar: `duration` 700 ms, `easing` `"in-out"`, satırlar arası `stagger` 160 ms. Olağan `TextOptions` geçerlidir
  (`delay`, `from`, `out`, `iterations`, `essential`).
- İşaret animasyondan sonra kalır (`keep: true`). Kaldırıp özgün metni geri koymak için dönen nesnede `stop()`
  çağırın; `out: true` çizgiyi geri siler.
- Arka plan olduğu için kaydırılan satırlarda metni izler (her satıra bir şerit) ve yazı yönüne uyar.
- Azaltılmış harekette bitmiş alt çizgi bir anda görünür.

## Dönüş değeri

Bir `TextAnimation` (`playback`, `split`, `finished`, `replay()`, `stop()`).

## Örnek

```tsx
import { underline } from "march/motion/text";
import { onCleanup } from "march";

function Pitch() {
  let key!: HTMLElement;
  let anim: ReturnType<typeof underline> | undefined;

  // Underline the key phrase after the page has settled
  queueMicrotask(() => { anim = underline(key, { color: "var(--m-primary)", delay: 400 }); });
  onCleanup(() => anim?.stop());

  return <p>Derleme adımı <span bind:this={key}>olmadan yayınlayın</span>, her seferinde.</p>;
}
```

## Sık yapılan hatalar

- Uzun bir paragraf bloğuna uygulamak: kaydırılan her satır kendi alt çizgisini alır; yalnız vurgulanacak ifadeyi satır
  içi bir öğeye sarın.
- Kendiliğinden kaybolmasını beklemek: `stop()` ya da `out: true`'ya kadar kalır.
- `color`'a gradyan ya da görsel vermek: tek bir CSS rengi olmalıdır.
