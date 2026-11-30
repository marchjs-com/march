`Noise`, kendi yüzeyinin üzerine hafif bir film greni dokusu bindiren bir sarmalayıcı `<div>`'dir. Düz bir renk ya da
pürüzsüz bir gradyan dijital görünür; biraz gren onu basılı ya da fotoğrafik hissettirir ve gradyanlardaki renk
bantlanmasını gizler.

## Ne zaman kullanılır

- İnce, dokunsal bir gren isteyen bir karşılama, kart ya da bölüm arka planı: **Noise** ile sarın.
- Hareketli ya da parlayan arka plan: `Aurora`, `Particles`.
- Elinizde zaten bir öğe varsa ve yalnız gren istiyorsanız sarmak yerine ona `m-noise` CSS sınıfını ekleyin: bileşen
  tam olarak bu sınıfı taşıyan bir `div`'dir.

## Nasıl çalışır

`Noise(props)`, `props.children`'ı içeren `<div class="m-noise {class}">` döndürür. Tüm görsel iş
`march/motion/motion.css` içindeki CSS'tir (o stil dosyasını yükleyin; `march/fx/fx.css` içermez):

- `.m-noise` `position: relative; isolation: isolate` verir; böylece grenin bu kutunun içinde kalacağı yerel bir
  yığın bağlamı oluşur.
- `.m-noise::after`, `opacity: 0.08` ve `mix-blend-mode: overlay` ile mutlak konumlu bir katmandır (`inset: 0`,
  `z-index: -1`, `pointer-events: none`); içi satır içi bir SVG `feTurbulence` fraktal gürültü karosuyla (160 px,
  tekrarlanan) doldurulur. Katman kutunun içeriğinin arkasında (yalıtılmış bağlamda `z-index: -1`) ama arka planının
  üstünde olduğu için metin ve denetimler net ve tıklanabilir kalır, arka plan gren kazanır.
- Gren durağandır: hiçbir şey canlandırılmaz, JavaScript çalışmaz; maliyeti bir SVG data URI'si ve bir karıştırmadır.

Yalnız `class` ve `children` prop'ları kullanılır. Diğer prop'lar (`style`, `id`, `aria-*`) aktarılmaz; onlar için
`m-noise` sınıflı düz bir öğe kullanın.

## Prop'lar

- `children`: grenin üstünde görünen içerik. Herhangi bir düğüm.
- `class`: sarmalayıcıya ek sınıflar; örneğin kendi arka plan renginiz ya da gradyanınız (gren, kutunun üzerinde
  görünebileceği bir arka plana ihtiyaç duyar).

## Örnek

```tsx
import { Noise } from "march/fx";
import "march/motion/motion.css";

function PricingCard() {
  return (
    <Noise class="pricing-card">
      <h3>Pro</h3>
      <p>Yayına çıkmak için gereken her şey.</p>
    </Noise>
  );
}
```

```css
/* The grain is drawn over this background */
.pricing-card {
  padding: 2rem;
  border-radius: 1rem;
  background: linear-gradient(135deg, #6d5dfc, #22d3ee);
  color: white;
}
```

## Sık yapılan hatalar

- `march/motion/motion.css`'i unutmak: onsuz sarmalayıcı düz bir `div`'dir ve gren görünmez.
- Saydam bir kutuda gren beklemek: katmanın karışacağı görünür bir arka plan gerekir.
- `Noise`'a `style` ya da `id` verip `div`'de görmeyi beklemek: yalnız `class` ve `children` kullanılır.
