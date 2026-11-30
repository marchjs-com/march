`hoverParallax`, bir kapsayıcıya **işaretçi altında derinlik** kazandıran bir `use:` eylemidir (action). İşaretçi
kapsayıcı üzerinde hareket ettikçe `data-depth` işaretli çocuklar kayar: derinliği büyük katman daha çok oynar; böylece
arka plan, orta katman ve ön plan bir diorama gibi ayrışır. İşaretçi ayrılınca katmanlar yay gibi eski yerine döner.
"Hero kart" ve "cam kart" tasarımlarındaki efekt budur.

## Ne zaman kullanılır

- Fareye tepki veren, üst üste katmanlardan (gökyüzü, tepeler, karakter) oluşan bir hero görseli için.
- İşaretçiye doğru eğilmesi ve hareketli bir parlama göstermesi gereken bir kart için (`tilt`, `glare`).
- İşaretçiyi izleyen tek bir öğe için `magnet`; katmansız tüm öğenin 3B eğilmesi için `tilt`; işaretçi yerine sayfa
  kaydırmasıyla kayan katmanlar için `parallax`.

## Nasıl çalışır

`pointermove` olayında eylem, işaretçiyi kapsayıcı içinde her eksende -0,5 ile 0,5 arasında bir nokta olarak ölçer
(0 merkezdir). `selector` ile bulunan her katman (varsayılan `[data-depth]`) `translate3d(x * d, y * d, 0)` alır;
`d = data-depth × depth` px'tir. Sayısı olmayan katman `1` sayılır; negatif depth katmanları işaretçiden uzaklaştırır.
Yazmalar kare başına bire toplulaştırılır ve yalnızca `transform`'a dokunulur.

- `tilt` (derece): kapsayıcının kendisini de döndürür, `perspective(900px) rotateX / rotateY`.
- `layerTilt` (derece): her katmanı kendi merkezi etrafında da döndürür. Derinlik hissi için kapsayıcıda CSS
  `perspective` gerekir.
- `glare`: işaretçinin her katman içindeki konumunu `--m-glare-x` ve `--m-glare-y` özel özelliklerine (px) yazar; CSS ile
  çizilen bir parlama onu izleyebilir.
- `pointerleave` olduğunda (varsayılan) her katman bulunduğu yerden dinlenme konumuna yay gibi döner (spring-wobbly,
  700 ms). `hold: true` ile poz işaretçinin ayrıldığı yerde kalır; işaretçi herhangi bir yerden geri geldiğinde
  katmanlar tutulan pozdan oraya yumuşakça gider, asla sıçramaz.

Azaltılmış harekette işaretçi hareketleri yok sayılır. Dönen temizlik fonksiyonu yayları iptal eder ve dinleyicileri
kaldırır.

## Seçenekler

`{ depth, selector, tilt, layerTilt, hold, glare }`; hepsi isteğe bağlı.

- `depth` (px, varsayılan `14`): `data-depth="1"` olan katmanın en büyük kayması.
- `selector` (varsayılan `"[data-depth]"`): hangi alt öğelerin katman olduğu.
- `tilt` (derece, varsayılan 0), `layerTilt` (derece, varsayılan 0), `hold` (varsayılan false), `glare` (varsayılan false).

## Örnek

```tsx
import { hoverParallax } from "march/motion"; // brings the `use:hoverParallax` action into scope

export function HeroCard() {
  return (
    // `perspective` makes the layer tilt readable; the action itself needs no setup
    <div class="hero" style={{ perspective: "800px" }} use:hoverParallax={{ depth: 18, tilt: 6, glare: true }}>
      <img class="layer" data-depth="0.3" src="/sky.png" alt="" />
      <img class="layer" data-depth="0.6" src="/hills.png" alt="" />
      <h2 class="layer" data-depth="1">Aurora</h2>
    </div>
  );
}
```

Fonksiyon olarak da çağırabilirsiniz: `const off = hoverParallax(el, { depth: 12 })`; `off()` durdurur.

## Sık yapılan hatalar

- Katmanları, kayma boş kenarları gösterecek biçimde yerleştirmek: arka plan katmanlarını kapsayıcıdan büyük yapın
  (`inset: -5%`) ve kapsayıcıya `overflow: hidden` verin.
- `data-depth`'i kapsayıcının kendisine koymak: yalnızca alt öğeler katmandır.
- Dokunmatik ekranda beklemek: işaretçi hareketini dinler; üzerine gelme (hover) yoksa etkisi olmaz.
