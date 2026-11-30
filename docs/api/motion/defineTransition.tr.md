`defineTransition(name, make)` `transition:` yönergesi için yeni bir giriş-çıkış efekti oluşturur; örneğin `<div transition:pop />`.
Yönerge, bir öğe DOM'a eklendiğinde (örneğin `<If>` ile) efektinizi, kaldırıldığında aynı efekti tersine oynatır. Öğe, çıkış
animasyonu bitene kadar DOM'da kalır.

## Ne zaman kullanılır

- Belirip kaybolan öğeler için özel giriş ve çıkış: **defineTransition**.
- Yerleşik adlar (`fade`, `slide`, `scale`, `blur`, `fly`): `import "march/motion/install"` ya da `installTransitions()` sonrası
  hazırdır.
- Router'ın yönettiği sayfa değişimi: **definePageTransition**.
- Elinizdeki bir öğe üzerinde efekt: **animate**.

## Nasıl çalışır

`make(options)`, yönergenin seçenekleriyle çağrılır ve **girişin** karelerini döndürür: anahtar kare dizisi (`[gizli, görünür]`) ya da
özellik indeksli nesne. Motor bunları "in" için ileri, "out" için **ters** oynatır; yani yalnız bir yönü anlatırsınız.

- Seçenekler şablondan gelir: `<div transition:pop={{ duration: 300, easing: "spring" }} />`. `duration`, `delay`, `easing`
  zamanlama için kullanılır; gerisi (`x`, `y`, `amount`, `start` ya da kendinizin okuduğu her şey) sizindir.
- Varsayılan zamanlama: girişte 220 ms, çıkışta 160 ms; easing girişte `"easeOutCubic"`, çıkışta `"easeInCubic"`. `delay` yalnız
  girişe uygulanır.
- Motor animasyonu olarak çalışır: küresel hız, "hepsini durdur" ve azaltılmış hareket geçerlidir.
- Ad `defineTransition` çağrıldığında kaydedilir. Başlangıçta, kullanan şablon render edilmeden önce bir kez çağırın.

## Parametreler

- `name` (string): `transition:ad` olarak kullanılır.
- `make(o)`: `o` seçenekleri için `Keyframe[]` ya da `PropertyIndexedKeyframes` döndürür (`TransitionOptions`: `duration`,
  `delay`, `easing`, `x`, `y`, `amount`, `start`).

## Örnek

```tsx
import { defineTransition } from "march/motion";

// An entrance that pops from small and slightly rotated; the exit is its reverse
defineTransition("pop", (o) => [
  { opacity: 0, transform: `scale(${o.start ?? 0.5}) rotate(-6deg)` },
  { opacity: 1, transform: "none" },
]);

function Menu() {
  let $open = false;
  return (
    <div>
      <button on:click={() => ($open = !$open)}>Menu</button>
      <If when={$open}>
        <ul transition:pop={{ duration: 260, easing: "spring", start: 0.6 }}>
          <li>Profile</li>
          <li>Sign out</li>
        </ul>
      </If>
    </div>
  );
}
```

## Sık yapılan hatalar

- İki yönü de döndürmek: yalnız giriş anlatılır; çıkış otomatik olarak onun tersidir.
- Karelerde yerleşim özelliklerini kullanmak: `opacity`, `transform`, `filter` ile kalın.
