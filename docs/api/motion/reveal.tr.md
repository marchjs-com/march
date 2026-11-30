`reveal`, bir öğenin ilk kez görünüme kaydırıldığında solarak ve yukarı kayarak yerine gelmesini sağlayan eylemdir. O ana
kadar öğe görünmezdir (opaklık 0); böylece uzun bir sayfa yüklenince bütünüyle çizilmek yerine okuyucu aşağı indikçe
canlanır. Öğe başına bir kez oynar.

## Ne zaman kullanılır

- Okuyucu ulaşınca girmesi gereken bölüm, kart ya da başlık: `use:reveal`.
- Seçeneksiz sıradan içerikte aynı şey: ortak prop `m:reveal` (`m:reveal`, ms cinsinden gecikme için
  `m:reveal={200}` ya da seçenek nesnesi); herhangi bir öğede ya da bileşende eylem yazmadan çalışır.
- Yalnızca animasyon değil, görününce kod çalıştırması ya da sınıf eklemesi gereken şey: `inView`.
- Fade, up, scale, blur, flip ve kademe seçenekleri olan bir bileşen: `Reveal` bileşeni.

## Nasıl çalışır

Bağlanırken eylem satır içi `opacity: 0` yazar (azaltılmış harekette yazmaz, öğe görünür kalır) ve öğeyi `once: true` ile
`inView`'a verir. `inView`, öğenin %15'i göründüğünde tetiklenen bir `IntersectionObserver` kullanır; alt kenar
görünümün %10 içine çekilmiştir, yani animasyon tam kenarda değil biraz önce başlar. O anda satır içi opaklık
kaldırılır ve öğe `opacity: 0; translateY(24px)` durumundan doğal haline animasyonlanır: varsayılan 600 ms,
`easeOutExpo`. Animasyon hareket motorundan geçtiği için genel hız, duraklatma ve azaltılmış hareket geçerlidir.
`IntersectionObserver` yoksa öğe hemen gösterilir. Sayfa önceden üretilmiş ve devralınıyorsa (`<html
data-m-hydrating>`) eylem hiçbir şey yapmaz: öğe zaten ekrandadır ve titremeyi önlemek gerekir.

## Seçenekler

`use:reveal={{ delay, duration, frames }}` biçiminde bir nesne verin (hepsi isteğe bağlı).

- `delay` — animasyon başlamadan önceki ms (varsayılan 0); elle kademe için artan değerler verin.
- `duration` — ms (varsayılan 600).
- `frames` — varsayılan solma-yükselme yerine kendi keyframe'leriniz, örneğin
  `[{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "none" }]`.

## Dönüş değeri

Gözlemciyi bırakan bir temizlik fonksiyonu (`use:` çağırır).

## Örnek

```tsx
import { reveal } from "march/motion";

function Features(props: { items: { title: string; text: string }[] }) {
  return (
    <section class="features">
      <h2 use:reveal>What you get</h2>
      <For each={props.items} key="title">
        {(item, i) => (
          // each card waits a little longer than the previous one
          <article use:reveal={{ delay: i() * 80 }}>
            <h3>{item().title}</h3>
            <p>{item().text}</p>
          </article>
        )}
      </For>
    </section>
  );
}
```

## Sık yapılan hatalar

- İlk boyama için önemli, ekranın üst kısmındaki içerikte kullanmak: öğe gözlemlenene kadar gizlidir.
- Öğeye kendi `opacity` ya da `transform` stilini vermek: giriş animasyonu çalışırken ikisini de devralır.
- Yukarı kaydırınca yeniden oynamasını beklemek: yalnızca bir kez oynar.
