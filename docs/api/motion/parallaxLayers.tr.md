`parallaxLayers(container, options?)`, bir grup alt elemana farklı derinlikler verir: kap ekrandan geçerken her alt eleman
kendi hızında hareket eder; böylece gökyüzü, dağlar ve ön planı olan bir kahraman bölümü katmanları arasında gerçek bir
boşluk varmış gibi görünür. Her katmanı `data-depth` ile (-1 ile 1 arası) işaretler ve fonksiyonu kapta bir kez çağırırsın.

## Ne zaman kullanılır

- Üst üste katmanlardan oluşan bir sahne (kahraman bölümü, açılış bölümü, illüstrasyon): **parallaxLayers**.
- Tek hızı olan tek eleman: **parallax** eylemi.
- Kaydırmaya değil fareye ya da eğime tepki veren katmanlar: `use:hoverParallax`.
- Sahne sabit dururken adımları sırayla beliren bölüm: **stickyReveal**.

## Nasıl çalışır

Fonksiyon katmanları bulur (varsayılan `[data-depth]`) ve motorda duraklatılmış tek bir zaman çizelgesi kurar: her katman
dikey olarak `+d/2` ile `-d/2` piksel arasında hareket eder; burada `d = depth * strength`. Bu zaman çizelgesi oynatılmaz,
sürüklenir: **onScrollProgress** kabın görünümden geçişini verir (altta girmeye başlarken 0, üstten çıkmışken 1) ve zaman
çizelgesi o noktaya götürülür. Böylece tüm katmanlar tek saati ve tek kaydırma dinleyicisini paylaşır.

- Derinlik 1 (varsayılan `strength` 120 ile) geçiş boyunca 120 px gider; yerinin 60 px altından 60 px üstüne. Bu sayfadan
  hızlıdır: izleyiciye yakın görünür.
- Derinlik 0 hiç oynamaz. Negatif derinlik tersini yapar: sayfanın gerisinde kalır, uzaktaki bir şey gibi. -1 arka plan, -0.2
  neredeyse kıpırdamayan bir fon demektir.
- Özel bir `selector`'ın eşleştirdiği ve `data-depth` özniteliği olmayan katman 0.5 sayılır.
- Geçişin ortasında her katman kendi yerine döner; yerleşimi o ana göre tasarla.
- Azaltılmış hareket: katmanlar orta konumda (ofsetsiz) kalır. "Hepsini durdur" güncellemeleri durdurur.

Fonksiyon, dinleyicileri kaldıran ve zaman çizelgesini iptal eden (katmanları kendi stillerine döndüren) bir durdurma
fonksiyonu döndürür.

## Parametreler

- `container` - katmanları tutan eleman; varsayılan olarak kendi görünümden geçişi ölçülür.
- `options` - tümü isteğe bağlı:
  - `strength` - derinliği 1 olan katmanın geçiş boyunca gittiği piksel. Varsayılan `120`.
  - `selector` - hangi alt öğelerin katman olduğu. Varsayılan `"[data-depth]"`.
  - `source`, `track`, `range`, `axis` - **onScrollProgress**'teki gibi: sayfa yerine kaydırılan bir kutu, ölçülecek başka bir
    eleman (varsayılan kap), geçişin alt penceresi, yatay kaydırma. Katmanlar yine de dikey hareket eder.

## Dönüş değeri

Bir durdurma fonksiyonu.

## Örnek

```tsx
import { parallaxLayers } from "march/motion";

// an action: it gets the hero element and returns its cleanup
const scene = (hero: HTMLElement) => parallaxLayers(hero, { strength: 160 });

export const Hero = () => <header class="hero" use:scene style="overflow:hidden;position:relative;height:70vh">
  <img src="/media/sky.jpg"       alt="" data-depth="-0.8" />   {/* far: lags behind the scroll */}
  <img src="/media/mountains.png" alt="" data-depth="-0.3" />
  <img src="/media/trees.png"     alt="" data-depth="0.4" />    {/* near: slides faster than the page */}
  <h1 data-depth="0">Over the hills</h1>
</header>;
```

## Sık yapılan hatalar

- Katmanların gittiği yoldan küçük bir kapta `overflow: hidden` kullanmamak: katmanların kenarları görünür. Resimleri alt ve
  üstte yaklaşık `strength / 2` kadar büyük yap.
- -1..1 dışındaki `data-depth` sayılarının sınırlanmasını beklemek: sınırlanmazlar, yalnızca daha uzağa giderler.
- Bir katmana kendin `transform` vermek: çalıştığı sürece bu özelliğin sahibi zaman çizelgesidir.
- Katmanlar DOM'a girmeden çağırmak: katmanlar çağırdığın anda bir kez toplanır.
