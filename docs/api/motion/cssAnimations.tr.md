`cssAnimations(root)` düz CSS'in çalıştırdığı animasyonları ve geçişleri (`@keyframes`, `animation:`, `transition:`) tutacak bir
kulp verir. Tarayıcılar bunları `getAnimations()` ile sunar; bu fonksiyon bir kök öğenin (ya da tüm belgenin) altındakileri toplar
ve duraklatma, oynatma, bitirme, iptal etme ya da yavaşlatma için küçük bir denetleyici döndürür.

March ayrıca küresel hareket ayarlarını CSS animasyonlarına da ulaştırır: hız çubuğu, "hepsini durdur" ve azaltılmış hareket,
`.spinner { animation: spin 1s infinite }` gibi bir kuralı bir motor animasyonu gibi yönetir. `cssAnimations`, belirli bir grubu
kendiniz yönetmek istediğinizde kullanılır.

## Ne zaman kullanılır

- Bir diyalog açıkken bir panelin CSS animasyonlarını duraklatmak ya da yavaşlatmak: **cssAnimations(panel)**.
- Bir alt ağaçta çalışan tüm CSS geçişlerini sona atlatmak, örneğin yerleşimi ölçmeden önce: `.finish()`.
- Koddan başlattığınız animasyonlar: kendi denetimlerini döndüren **animate**.

## Nasıl çalışır

Fonksiyon çağrıldığı anda bir anlık görüntü alır: köke (ya da `document`'e) `getAnimations({ subtree: true })` uygular ve motorun
kendi animasyonlarını eler. Sonradan başlayan animasyonlar listede olmaz; `cssAnimations`'ı yeniden çağırın. Sözde öğe
(`::before`, `::after`) animasyonları ve View Transition anlık görüntüleri dahildir.

Dönen `CssControls` şunları verir:

- `animations`: bulunan `Animation[]`.
- `pause()`, `play()`: duraklat ya da sürdür.
- `finish()`: sona atla. Sonsuz (`infinite`) animasyonlar tarayıcıda hata verir ve dokunulmaz.
- `cancel()`: etkilerini kaldır (öğe animasyonsuz stiline döner).
- `rate(r)`: oynatma hızını ayarla; küresel hız ayarıyla çarpılır.

## Örnek

```tsx
import { cssAnimations } from "march/motion";

function Panel() {
  let $paused = false;
  let panel!: HTMLElement;

  const toggle = () => {
    $paused = !$paused;
    // Re-collect every time: new animations may have started since the last call
    const css = cssAnimations(panel);
    if ($paused) css.pause(); else css.play();
  };

  return (
    <section bind:this={panel}>
      <button on:click={toggle}>{$paused ? "Play" : "Pause"} background</button>
      <div class="shimmer" />
    </section>
  );
}
```

## Sık yapılan hatalar

- Denetleyiciyi saklayıp yeni animasyonları da kapsamasını beklemek; yeni bir tane alın.
- Bir `transition` üzerinde `cancel()` çağırmak: öğe son stiline sıçrar; çoğunlukla istediğiniz `finish()`'tir.
- `animate` ile başlatılan animasyonlar için kullanmak: bunlar elenir; `Playback`'leri üzerinden yönetin.
