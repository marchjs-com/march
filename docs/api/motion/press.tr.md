`press`, bir öğeye dokunsal bir "basılma" hissi veren eylemdir: işaretçi basılıyken öğe biraz küçülür (varsayılan
%97), bırakılınca yaylanarak eski haline döner. Yalnızca `transform` değiştirdiği için yerleşim maliyeti yoktur;
kartları, karoları ve özel düğmeleri fiziksel hissettirmenin en hızlı yoludur.

## Ne zaman kullanılır

- Basılınca tepki vermesi gereken tıklanabilir kart, karo ya da özel denetim: **press**.
- Standart `Button` ya da `IconButton`: kendi basılı görünümleri var; `press` eklemeyin.
- Üzerine gelince tepki (işaretçiye çekilme, eğilme): aynı modüldeki `magnet` ve `tilt`.
- Basılan noktadan yayılan mürekkep dalgası: `ripple`.

## Nasıl çalışır

`use:press` (argümansız), `use:press={0.92}` (ölçek) ya da `use:press={{ scale, easing }}` biçiminde kullanılır.
`pointerdown`'da 90 ms'lik küçülmeyi oynatır ve tutar; `pointerup`, `pointerleave` ya da `pointercancel`'da tutulan
animasyonu iptal eder ve `none`'a dönüşü oynatır: varsayılan yavaşlamayla 160 ms, yavaşlama bir yaysa (adı `spring` ile
başlayan) kendi doğal süresiyle. Dönüş "fill" kullanmaz; sonradan hiçbir transform kalmaz, öğeye hemen yeniden
basılabilir. Temizlikte çalışan animasyonları iptal eder.

Hareket motorundan geçtiği için genel hız ve duraklatma geçerlidir. Azaltılmış harekette basış hiçbir şey yapmaz.

## Parametreler

- `el` — öğe (`use:` verir).
- `raw` — isteğe bağlı: bir sayı (basılı ölçek) ya da `{ scale?: number; easing?: string }`. `scale` varsayılanı
  `0.97`, `easing` varsayılanı `"easeOutBack"`. Zıplayan bir dönüş için `"spring-wobbly"` kullanın.

## Dönüş değeri

Animasyonları iptal edip dinleyicileri kaldıran bir temizlik fonksiyonu. `use:` bunu sizin yerinize çağırır.

## Örnek

```tsx
import { press } from "march/motion";

function PlanCard(props: { name: string; price: string; onPick: () => void }) {
  return (
    <div class="plan" role="button" tabindex="0" on:click={props.onPick}
      // a deeper press with a bouncy release
      use:press={{ scale: 0.94, easing: "spring-wobbly" }}>
      <h3>{props.name}</h3>
      <p>{props.price}</p>
    </div>
  );
}
```

## Sık yapılan hatalar

- Kendi `transform`'unu ayarlayan bir öğeye (döndürülmüş kart) `press` koymak: animasyon oynarken transform'u ezer.
- Klavye geri bildirimi beklemek: `press` yalnızca işaretçiyi dinler. Klavye kullanıcıları için `:active` ya da
  `:focus-visible` stili verin.
- Büyük öğelerde `0.5` gibi çok küçük bir `scale`: küçülme basış gibi değil, hata gibi görünür.
