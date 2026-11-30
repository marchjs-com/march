`Particles` bir canvas üzerinde yavaşça süzülen küçük noktalardan oluşan bir alan çizer; noktalar yaklaştığında ince
çizgilerle birleşebilir ve istenirse fare imlecine doğru çekilir. Karşılama bölümleri ve açılış sayfaları için süs
niteliğinde bir arka plandır; veri görselleştirmesi değildir.

## Ne zaman kullanılır

- Bir başlığın arkasında sakin, "ağ" tarzı hareketli bir arka plan: **Particles**.
- Nokta yerine yumuşak, bulanık renk lekeleri: `Aurora`.
- Tek seferlik kutlama: `confetti`. Bir kartta imleci izleyen ışık: `spotlight`.
- Gerçek veri grafikleri: bunu değil, grafik motorunu kullanın.

## Nasıl çalışır

`Particles` tek bir `<canvas>` döndürür (`class="m-fx-canvas"`, `aria-hidden="true"`, `role="presentation"`; yardımcı
teknolojiler atlar). Reaktif değildir: `count`, `speed`, `links`, `color` ve `interactive` oluşturulurken bir kez
okunur; noktaların konumları sinyallerde değil, düz nesnelerde tutulur.

- Canvas boyutunu yerleşimdeki kutusundan alır (bir `ResizeObserver` onu eşler; cihaz piksel oranı en fazla 2'dir).
  Noktalar canvas gerçek bir boyuta kavuşunca oluşturulur; yani eklenmeden önce kurulması sorun değildir. Sonraki
  yeniden boyutlandırmalarda noktalar yeni kutuya göre ölçeklenir.
- Her karede (hareket motorunun kare saatinde) her nokta hızı kadar ilerler, hızının %0,5'ini kaybeder (sürtünme) ve
  kenarlardan seker. `links` pikselden yakın noktalar, uzaklıkla sönen bir çizgiyle birleştirilir.
- `interactive` ile, canvas üzerindeki fare imleci 140 px içindeki noktaları kendine çeker. Canvas genelde içeriğin
  arkasında durduğu için dinleyici pencerededir; dokunmatik ve kalem girişi yok sayılır.
- Sekme gizlenince çizim durur, görününce devam eder. Azaltılmış harekette tek bir durağan kare çizilir.
- Temizlik otomatiktir: kare döngüsü, yeniden boyutlandırma gözlemcisi ve dinleyiciler, onu oluşturan sahiple birlikte
  kaldırılır.

## Prop'lar

- `count` (varsayılan `70`): nokta sayısı. Nokta çoğaldıkça çizgi denetimi artar; `links` ile birlikte birkaç yüzün
  altında tutun.
- `speed` (varsayılan `0.35`): başlangıç hızı; her noktaya eksen başına bu değerin yarısına kadar rastgele hız verilir.
- `links` (varsayılan `110`): iki noktayı çizgiyle birleştiren piksel mesafesi. `0` çizgi çizmez.
- `color` (varsayılan `"var(--m-primary)"`): herhangi bir CSS rengi, `var()` başvuruları dahil. Canvas `var()`
  okuyamadığı için canvas'ın bulunduğu yerde gerçek bir renge çözülür; canvas boyutlandığı anda geçerli tema ve
  vurguyu izler.
- `interactive` (varsayılan kapalı): yukarıdaki imleç çekimini açar.
- `class`: ek sınıflar. Canvas'ı konumlu bir üst öğenin içinde içeriğin arkasına yaymak için `m-fx-fill` kullanın.

## Örnek

```tsx
import { Particles } from "march/fx";

function Hero() {
  return (
    <section style={{ position: "relative", minHeight: "60vh", overflow: "hidden" }}>
      {/* Behind the content: absolutely positioned, fills the section */}
      <Particles class="m-fx-fill" count={90} links={120} speed={0.3} color="var(--m-accent, var(--m-primary))" interactive />
      <div style={{ position: "relative", zIndex: 1 }}>
        <h1>Hareket eden bir şey kurun</h1>
      </div>
    </section>
  );
}
```

## Sık yapılan hatalar

- Boyut vermemek: `m-fx-fill` (ya da kendi CSS'iniz) yoksa canvas, yüksekliği olmayabilecek bir üst öğenin
  `display: block; width: 100%; height: 100%` değerlerini alır ve hiçbir şey görünmez.
- `count` ya da `color`'ı sinyalle değiştirip güncelleme beklemek: prop'lar bir kez okunur; bileşeni yeniden oluşturun
  (örneğin onu çizen `<If>`'i kapatıp açarak).
- Canvas'ın içeriğinizi örtmesine izin vermek: içeriğin arkasında durmalıdır (`z-index`); `m-fx-fill` `z-index: 0`
  kullanır, içeriğe daha yüksek bir `z-index` ve `position: relative` verin.
