`animateEl(el, frames, options)` sıradan bir tarayıcı animasyonu (`el.animate(...)`) başlatır; ancak bunu March hareket
motoruna kaydeder. Böylece diğer tüm animasyonlar gibi küresel hızı, "hepsini durdur" ve azaltılmış hareket
ayarlarını izler. March'ın `Playback`'i yerine tarayıcının kendi `Animation` nesnesini döndürür (tarayıcıda Web
Animations API yoksa `null`).

Ham `Animation` nesnesine ihtiyaç duyan bileşen kodu için düşük seviyeli bir yapı taşıdır: `currentTime` okumak,
`playbackRate`'i kendiniz ayarlamak ya da var olan bir API'ye bağlamak (marquee, küçük bir pop) gibi.

## Ne zaman kullanılır

Uygulama kodunda **animate** kullanın: `finished`, `seek`, `reverse`, kademeli başlatma (stagger), adlandırılmış
easing'ler (`"spring"`, `"expo"`...) ve WAAPI'nin çalıştıramadığı durumlar için yedek yol sunan bir `Playback`
döndürür. `animateEl`'e yalnız gerçek bir `Animation` nesnesini bunu bekleyen bir yere vermeniz gerektiğinde ve
aşağıdaki sınırları kabul ettiğinizde başvurun.

## Nasıl çalışır

- Seçenekler tarayıcının `KeyframeAnimationOptions` nesnesidir: `duration`, yalnız CSS metni olarak `easing`
  (`"ease-out"`, `"cubic-bezier(...)"`, `"linear(...)"`), `fill`, `iterations`, `delay`. March easing adları ve
  küresel varsayılan süre burada **uygulanmaz**.
- Animasyon hemen başlar. Motor bitene ya da iptal edilene kadar onu izler. Hareket duraklatıldığında ("hepsini
  durdur") duraklar, sonra devam eder; küresel hız oynatma hızını değiştirir.
- `el.animate`'in olmadığı yerde (test DOM'u, eski tarayıcı) `null` döner: kontrol edin.

## Parametreler ve dönüş

- `el`: animasyonlanacak `Element`.
- `frames`: `Keyframe[]` ya da `PropertyIndexedKeyframes` nesnesi.
- `opts`: `KeyframeAnimationOptions`.
- Dönüş: `Animation | null`.

## Örnek

```ts
import { animateEl } from "march/motion";

// A subtle pulse on a badge, controlled by the global motion settings
export function pulse(badge: HTMLElement) {
  const a = animateEl(
    badge,
    [{ transform: "scale(1)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }],
    { duration: 600, easing: "ease-in-out", iterations: 3 },
  );
  // null means no Web Animations API: nothing to wait for
  return a ? a.finished : Promise.resolve();
}
```

## Sık yapılan hatalar

- `easing` olarak `"spring"` ya da `"out"` gibi bir March adı vermek: tarayıcı bunu tanımaz. `animate` kullanın.
- Bir `Playback` bekleyip `seek(ms)` kısayolunu ya da `reverse()` zincirini aramak; elinizde standart `Animation` var.
- `null` durumunu atlamak.
