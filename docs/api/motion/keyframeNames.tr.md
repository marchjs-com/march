`keyframeNames()`, hareket motoruna şu anda kayıtlı her **adlandırılmış animasyonun** adını döndürür: `keyframes()` ile
yaptıklarınız, `preset()` ile yapılan takma adlar ve `installPresets()` çalıştıktan sonra yerleşikler. Seçicilerin,
dokümantasyon sayfalarının ve animasyon oyun alanlarının arkasındaki listedir.

## Ne zaman kullanılır

- Bir açılır listeyi ya da galeriyi şu an kullanılabilen animasyonlarla doldurmak için.
- Bir testte bir modülün vaat ettiği adları kaydettiğini doğrulamak için.
- Bir alt kümeyi CSS'e aktarmak için: bu listeden (ya da kendi seçiminizden) adları `keyframesCss({ names })`'e verin.
- Tek bir animasyonu aramak için `getKeyframes(ad)`, oynatmak için `animate(el, ad)`.

## Nasıl çalışır

Motor ad kayıtlarını tek bir kayıt defterinde tutar. `keyframeNames()` anahtarlarını kayıt sırasıyla yeni bir dizi olarak
döndürür ve çağrı anında okunur; yani sonradan kaydedilen adlar elinizdeki bir dizide olmaz. İki tür girdi de görünür:
gerçek keyframe'ler ve başka keyframe'leri farklı zamanlamayla yeniden kullanan ön ayarlar. Easing adları ayrı bir kayıt
defteridir (`easingNames()`).

## Dönüş değeri

`string[]`: kayıtlı tüm keyframe ve ön ayar adları, kayıt sırasıyla.

## Örnek

```tsx
import { installPresets, keyframes, keyframeNames, animate } from "march/motion";

installPresets();
keyframes("wiggle", { transform: ["rotate(-3deg)", "rotate(3deg)"] }, { duration: 120, iterations: 6, direction: "alternate" });

export function AnimationPicker() {
  let box: HTMLElement;
  return (
    <div>
      {/* One button per registered animation, "wiggle" included */}
      <For each={keyframeNames()}>
        {(name) => <button on:click={() => animate(box, name())}>{name()}</button>}
      </For>
      <div bind:this={box} class="demo-box">Preview</div>
    </div>
  );
}
```

## Sık yapılan hatalar

- `installPresets()`'ten önce çağırıp `fadeUp`'ın nerede olduğunu merak etmek: yerleşikler kurmadıkça kayıtlı değildir.
- Diziyi başlangıçta önbelleğe almak: sonradan (tembel bir modül tarafından) kaydedilen animasyonlar eksik kalır.
- `easingNames()` ile karıştırmak: o animasyonları değil easing eğrilerini listeler.
