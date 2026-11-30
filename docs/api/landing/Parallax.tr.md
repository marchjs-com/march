`Parallax`, birkaç katmanı (görsel ya da herhangi bir düğüm) üst üste koyar ve bölüm kayıp geçerken onları farklı hızlarda
hareket ettirir; böylece sahne derinlik kazanır: uzaktaki gökyüzü yavaş süzülür, yakındaki tepeler daha hızlı kayar.
`pointer` ile katmanlar fareyle de, her biri kendi derinliğine göre biraz kayar. Bir hero'nun ya da hikâye bölümünün
arkasındaki dekordur.

## Ne zaman kullanılır

- Başlık içeriğinin arkasında süs amaçlı katmanlı bir sahne: **Parallax**. `Hero variant="parallax"` da onu kullanır; kendiniz
  kurmak yerine hero'ya `layers` verin.
- Tek bir arka plan görseli ya da videosu: `Overlay` ya da `VideoBackground`.
- Kaydırdıkça beliren içerik: `Reveal`; kaydırma konumuyla değişen içerik: `ScrollStory`.

## Nasıl çalışır

`Parallax`, her katman için bir `Overlay` içeren ve üstlerinde `children` içeriğinizi taşıyan bir kutu olan
`<div class="m-plx">` çizer. Katman `{ src?, alt?, content?, speed?, depth?, bleed?, opacity?, blend?, class? }`'dir:

- `src` bir görsel çizer; `src` yoksa `content` (herhangi bir düğüm: SVG, şekiller, metin) kullanılır. Listedeki ilk katman
  en uzaktadır ve en arkada durur; sonrakiler öndedir.
- **Kaydırma.** `speed` bölüm geçerken katmanın ne kadar hızlı hareket ettiğini belirler: `0` bölümü izler (parallax yok),
  pozitif bir değer (örneğin `0.3`) onu uzaktaki bir şey gibi sayfanın geride bırakır, negatif bir değer (`-0.2`) yakındaki
  bir şey gibi daha hızlı hareket ettirir. Varsayılan `0.2`'dir. Hareketi hareket çekirdeği sürer ve yalnız `transform`'u
  değiştirir; yeniden yerleşim olmaz.
- **İşaretçi.** `pointer` 0'dan büyükse (güç çarpanı; varsayılan 0 = kapalı) katman içerikleri fareyi yay etkisiyle izler.
  `depth` katmanın bölüm kenarındaki piksel olarak yolculuğudur (varsayılan `speed × 60`). İşaretçi kodu yalnız `pointer`
  kullanılınca yüklenir.
- **Taşma payı.** Katmanlar bölümden büyük çizilir; böylece hareket ederken kenarları görünmez; `bleed` bu ek paydır
  (varsayılan `12%`).
- `opacity` ve `blend` (bir CSS karışım kipi) katmanları birbirine karıştırır; `class` tek bir katmana sınıf ekler.
- `height` bölümün en küçük yüksekliğidir (varsayılan `26rem`). Azaltılmış hareket katmanları sabit bırakır.

## Prop'lar

- `layers` (zorunlu) — katmanlar, en uzaktaki ilk.
- `pointer` — işaretçiyi izleme gücü (varsayılan 0).
- `height` — CSS uzunluğu olarak en küçük yükseklik.
- `children` — katmanların üstündeki içerik.
- `class` — köke ek sınıf.

## Örnek

```tsx
import { Parallax } from "march/landing";

function Scene() {
  return <Parallax
    height="32rem"
    pointer={1}
    layers={[
      // far: lags behind the page
      { src: "/img/sky.jpg", alt: "", speed: 0.5 },
      { src: "/img/hills.png", alt: "", speed: 0.25, blend: "multiply", opacity: 0.9 },
      // near: moves faster than the page
      { content: <svg viewBox="0 0 200 60" width="200"><circle cx="30" cy="30" r="20" /></svg>, speed: -0.2 },
    ]}
  >
    <h2 class="scene-title">Built for the long road</h2>
  </Parallax>;
}
```

## Erişilebilirlik ve klavye

Katmanlar süstür: anlam taşımıyorlarsa görsellere boş `alt` verin ve asıl mesajı, okuma sırasındaki sıradan içerik olan
`children`'a koyun. Hiçbir şey odaklanabilir değildir. Azaltılmış harekette katmanlar sabit kalır.

## Sık yapılan hatalar

- Küçük bölümlerde büyük `speed` değerleri: katmanlar çok yol alır ve boşluklar görünebilir; `bleed`'i artırın ya da
  `speed`'i düşürün.
- Önemli metni bir katmanın `content`'ine koymak: hareket eder ve örtülebilir; `children` kullanın.
- Her katmana aynı `speed`'i vermek: o zaman derinlik olmaz; hızları değiştirin.
- Yalnız dokunmatik tasarımlarda `pointer` kullanmak: fareyi izler; telefonlarda yalnız kaydırma etkisi görünür.
