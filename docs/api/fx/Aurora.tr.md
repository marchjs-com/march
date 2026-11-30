`Aurora` üst öğesini, kuzey ışıkları gibi yavaşça süzülen, çok bulanık birkaç büyük renk lekesiyle doldurur. Karşılama
bölümleri, giriş ekranları ve kartlar için yumuşak, sakin bir arka plandır; canvas ya da JavaScript animasyonu
gerektirmez: CSS ile canlandırılan sade öğelerden oluşur.

## Ne zaman kullanılır

- Bir başlığın ya da kartın arkasında parlayan, atmosferik bir arka plan: **Aurora**.
- Çizgilerle birleşen çok sayıda küçük hareketli nokta: `Particles`.
- Bir yüzeyin üstünde film greni dokusu: `Noise`.
- Tek, durağan bir gradyan: düz CSS (`background: linear-gradient(...)`) yeter ve daha ucuzdur.

## Nasıl çalışır

`Aurora(props)` her renk için bir tane olmak üzere en fazla dört `<span class="m-aurora-blob">` içeren tek bir
`<div class="m-aurora" aria-hidden="true">` döndürür. Kapsayıcı `position: absolute; inset: 0; overflow: hidden;
z-index: 0` ve `filter: blur(60px) saturate(140%)`, `opacity: 0.55`, `pointer-events: none` değerlerini taşır. Her leke
`45vmax` çapında, `mix-blend-mode: screen` ile karışan bir dairedir; rengini `--m-aurora-color` CSS değişkeninden alır
ve kendi CSS animasyonuyla (`m-aurora`, tur başına 18 ila 30 saniye; lekeler hiç hizalanmasın diye farklı gecikmelerle)
hareket eder.

- Üst öğe **konumlu** olmalıdır (`position: relative` ya da static dışında herhangi bir değer); aksi halde aurora daha
  uzaktaki bir atasına göre yerleşir.
- `z-index: 0`'da durduğu için üstteki içeriğe `position: relative` ve daha yüksek bir `z-index` verin.
- Tamamen görseldir: yardımcı teknolojilerden gizlidir ve imleci hiç yakalamaz.
- `prefers-reduced-motion: reduce` altında animasyon kapanır; lekeler başlangıç yerlerinde kalır.
- Bulanıklık tarayıcının filtresiyle yapılır ve maliyetli kısım budur: ekran başına bir ya da iki aurora kullanın,
  kaydırılan listelerin arkasına koymayın.
- Modül tembel yüklenir: `march/fx` kendi CSS'iyle ayrı bir giriştir (`march/fx/fx.css`'i modülün kendisi içe aktarır).

## Prop'lar

- `colors` (`string[]`, varsayılan `["#6d5dfc", "#22d3ee", "#a3e635"]`): her leke için bir CSS rengi. Yalnız ilk
  **dört** kullanılır; fazlası yok sayılır. Tek renkli dizi tek leke verir. Değerler bir kez okunur, reaktif değildir.
- `class`: kapsayıcıya ek sınıflar (örneğin boyutu kendi CSS'inizle değiştirmek için).

## Örnek

```tsx
import { Aurora } from "march/fx";

function Login() {
  return (
    <main style={{ position: "relative", minHeight: "100vh", display: "grid", placeItems: "center" }}>
      {/* Brand colours from the theme tokens */}
      <Aurora colors={["var(--m-primary)", "#22d3ee", "#f472b6"]} />
      <form style={{ position: "relative", zIndex: 1 }}>
        <h1>Tekrar hoş geldiniz</h1>
        {/* fields … */}
      </form>
    </main>
  );
}
```

## Sık yapılan hatalar

- Konumlu olmayan bir üst öğede kullanmak: aurora yanlış kutuyu kaplar.
- Lekelerin bir `colors` sinyalini izlemesini beklemek: liste bir kez okunur; değiştirmek için bileşeni yeniden
  oluşturun.
- Metni doğrudan parlak renklerin üzerine koymak: içeriğin karşıtlığını artırın ya da daha koyu renkler seçin.
