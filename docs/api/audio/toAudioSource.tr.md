`toAudioSource(source, options)`, bir bileşenin esnek bir `source` prop'u kabul etmesinin tek satırlık yoludur. Değer zaten
bir `AudioSource` ise olduğu gibi döner; değilse (`"demo"`, `"mic"`, bir öğe, bir akış, sayı işlevi) yeni bir kaynak
üretilir ve geçerli sahibe bağlanır; bileşen kaldırılınca durur. March'ın her ses bileşeni `source` prop'unu bununla okur.

## Ne zaman kullanılır

- Kendi ses bileşenini (görselleştirici, kayıt göstergesi) yazıyorsan ve yerleşik olanlarla aynı `source` prop'unu almasını
  istiyorsan.
- Uygulamada bir kaynağı birkaç şey paylaşacaksa ya da `start()` / `stop()` sende olacaksa: `audioSource`'u kendin çağır,
  sonucu ver; `toAudioSource` onu olduğu gibi tutar ve asla durdurmaz.

## Nasıl çalışır

`isAudioSource(source)`'u çağırır. True ise aynı nesneyi döndürür; yani üstten gelen kaynağın sahibi üst bileşen kalır.
False ise `audioSource(source, options)` çağırır ve geçerli sahibe `onCleanup(() => s.stop())` kaydeder; bileşen yok
edilince mikrofon ya da demo grafiği bırakılır. Bu temizlik bir sahip ister: bileşen çalışırken çağır, sonradan bir olay
işleyicisinden değil. Yeni kaynak kendiliğinden başlar: sayı girdisi hemen, diğer girdiler
(`"mic"`, `"demo"`, öğe, akış) sayfanın ilk kullanıcı hareketinde (sayfada zaten bir hareket olduysa hemen); mikrofon izni
istemi de o zaman çıkar. Ölçmek için `use(el)` çağır. `audioSource` ile kendin yaptığın kaynak burada asla başlatılmaz ya da
durdurulmaz.

## Parametreler

- `source` — bir `AudioSource` ya da herhangi bir girdi (`AudioSourceLike`).
- `options` — `AudioSourceOptions` (`fftSize`, `smoothing`, `audible`, `bandEdges`); yalnızca kaynak üretilirken kullanılır.

## Dönüş değeri

Bir `AudioSource`: verdiğin ya da yeni üretilen.

## Örnek

```tsx
import { toAudioSource, type AudioSourceLike } from "march/audio";

// a tiny meter that works with source="mic", an <audio> element, or a shared AudioSource
function Glow(props: { source: AudioSourceLike }) {
  const src = toAudioSource(props.source);   // stops with this component if it was made here
  const el = <div class="glow" /> as HTMLElement;
  src.use(el);                               // measure while this element is on screen
  src.onUpdate(() => { el.style.opacity = String(0.3 + src.level() * 0.7); });
  return el;
}
```

## Sık yapılan hatalar

- Bileşen ya da etki dışında çağırmak: yeni kaynağın sahibi olmaz, hiç durdurulmaz.
- `props.source`'u bir kez okuyup prop sonradan değişince kaynağın değişmesini beklemek: kurulumda okunur.
- Mikrofonun çağrı anında başlamasını beklemek: sayfanın ilk hareketinde başlar. Başka bir an için kaynağı `audioSource` ile kur ve `start()`'ı kendin çağır.
