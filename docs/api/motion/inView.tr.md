`inView`, bir öğe **görünüm alanına kaydırıldığında** tepki veren bir `use:` eylemidir (action). Varsayılan olarak
öğe ilk kez görüldüğünde `is-visible` sınıfını bir kez ekler ve izlemeyi bırakır. Girişi CSS'te biçimlendirirsiniz
(`.card` saydam, `.card.is-visible` değil) ya da kodda bir şey yapmak için `enter` / `leave` geri çağrıları verirsiniz.
`IntersectionObserver` kullanır; öğe ekran dışındayken maliyeti yoktur.

## Ne zaman kullanılır

- "Kaydırınca belir": bölümler görünüme girerken solarak ve kayarak gelsin.
- Yalnızca görüldüğünde bir şey başlatmak: bir sayaç, bir video, bir grafiğin animasyonu.
- Hazır soluk-ve-kay girişi için: `use:reveal`; o `inView` artı bir animasyondur.
- Kaydırma konumuna bağlı sürekli bir efekt için: `scrollProgress()` ya da `parallax`.

## Nasıl çalışır

Oluşturulduğunda öğeyi gözlemler. Öğenin en az `threshold` kadarı görünüm alanı içindeyse görünür sayılır; görünüm
alanının alt kenarı `rootMargin` kadar yukarı alınır (varsayılan `"0px 0px -10% 0px"`: alt kenarın %10 yukarısında
olmalıdır, bu yüzden ilk piksel göründüğü anda tetiklenmez).

- Görünür olduğunda: sınıf eklenir ve `enter(el)` çağrılır.
- `once` ile (varsayılan; `false` dışındaki her şey) gözlemci kesilir: bir kez tetiklenir.
- `once: false` ile izlemeye devam eder; öğe görünümden çıkınca sınıf kaldırılır ve `leave(el)` çağrılır; böylece
  efekt her seferinde yeniden oynar.
- `IntersectionObserver` yoksa (çok eski ortamlar, bazı test DOM'ları, sunucu tarafı render): öğe hemen görünürmüş gibi
  davranır.

Gözlemciyi kesen bir temizlik fonksiyonu döndürür; derleyici öğe kaldırılınca onu çağırır.

## Seçenekler

Eylemin değeri olarak verin: `use:inView={{ once: false }}`. Hepsi isteğe bağlıdır.

- `once` (boolean, varsayılan true): ilk seferden sonra dur.
- `threshold` (0..1, varsayılan `0.15`): öğenin görünmesi gereken oran.
- `rootMargin` (CSS kenar boşluğu dizesi, varsayılan `"0px 0px -10% 0px"`).
- `className` (varsayılan `"is-visible"`): eklenecek sınıf.
- `enter(el)` / `leave(el)`: geri çağrılar.

## Örnek

```tsx
import { inView } from "march/motion";

export function Features() {
  return (
    <section>
      {/* Adds .is-visible once; the CSS below does the animation */}
      <article class="card" use:inView>Fast</article>
      {/* Replays every time it enters or leaves, and tells the app */}
      <article class="card" use:inView={{ once: false, threshold: 0.5, enter: () => console.log("seen") }}>Small</article>
    </section>
  );
}
/* CSS:
.card { opacity: 0; transform: translateY(16px); transition: opacity .4s, transform .4s; }
.card.is-visible { opacity: 1; transform: none; }
*/
```

## Sık yapılan hatalar

- İçeriği CSS ile gizleyip JavaScript'i olmayan ya da `IntersectionObserver` desteklemeyen kişiler için `inView`'a
  güvenmek: gizleme stilini yalnızca betiğin çalışabildiği yerde ekleyin.
- Yüksek `threshold` ile uzun öğeler: görünüm alanından uzun bir bölüm hiçbir zaman %50 görünür olamaz; küçük bir eşik
  kullanın.
- Varsayılan `once` ile `leave`'in çağrılmasını beklemek: yalnızca `once: false` ile çalışır.
