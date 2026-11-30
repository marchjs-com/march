`Sparkline`, bir metin satırına, tablo hücresine ya da karta sığan minik bir grafiktir: yalnızca bir sayı serisinin
biçimi; eksen, ızgara, gösterge ya da araç ipucu yok. "Yükseliyor mu düşüyor mu, ne kadar düzenli?" sorusunu bir bakışta,
düzinelerce satır için aynı anda yanıtlar (izleme listesindeki hisse fiyatları, pano kartındaki günlük kayıtlar, sunucu
başına yanıt süreleri). Üç çeşidi var: eğilim çizgisi, minik sütunlar ve kazan / kaybet şeridi.

## Ne zaman kullanılır

- Bir sayının yanında ya da tablonun her satırında derli toplu bir eğilim: **Sparkline**.
- Kesin okunması gereken bir eğilim (eksenler, üstüne gelince değerler, birden çok seri): tam çizgi grafik.
- Tek bir yüzde: **ProgressRing**; bir metriğin hedefe göre durumu: **BulletChart**.
- Bir kategorinin çok sayıda değerinin yayılımı: **BoxPlot**.

## Nasıl çalışır

`Sparkline` bir kez çalışır ve bir `<svg>` döndürür; `data` ve diğer her prop düz değer ya da sinyal / fonksiyon alır, yani
`data={$series}` resmi veriyle eşgüdümlü tutar.

- **Veri.** `data` bir sayı dizisidir (`[3, 5, 4, 8]`) ya da sayıyı `y`'nin seçtiği (anahtar ya da getter:
  `y="price"`) nesne dizisi. Sayı olmayan girdiler (`null`, `undefined`, yazı) sütun ve kazan / kaybet çeşitlerinde boşluk
  bırakır; çizgide çizgi onları atlar ve iki yandaki noktaları birleştirir. Boş seri hiçbir şey çizmez ve erişilebilir
  metin olarak "No data" verir (`empty` değiştirir).
- **Çeşitler.** `variant="line"` (varsayılan) son noktada işaretli (`dot`, varsayılan `true`) bir çizgi çizer;
  `area` ile altı dolar. `"bar"` değer başına bir minik sütun çizer: sıfır tabanından pozitifler yukarı, negatifler aşağı
  (çubuklar her zaman 0'ı aralığa katar). `"winloss"` büyüklükleri yok sayar: her pozitif değer için yukarı bir blok,
  her negatif için aşağı bir blok, 0 için kısa bir çizgi; sonuçlar (kazandı / kaybetti) ya da yükselen / düşen günler için.
- **Aralık.** Çizgi, en düşük ve en yüksek değeri küçük bir kenar boşluğuyla yüksekliğe sığdırır; bu yüzden küçük
  değişimli düz bir seri bile canlı görünür. Değişimi sıfıra göre dürüstçe göstermek için 0'ı katan `zero` ver.
  Bütün değerleri eşit seri ortada düz bir çizgi olur.
- **Çok nokta.** Değer sayısı piksel genişliğinin iki katından fazlaysa çizgi, biçimi koruyan bir algoritmayla (LTTB)
  seyreltilir; böylece tepeler ve çukurlar kaybolmaz.
- **Boyut.** `width` (varsayılan 120) ve `height` (varsayılan 32), px cinsinden sayı ya da öğeyi boyutlandıran bir CSS
  uzunluğudur (`"100%"`). Svg `preserveAspectRatio="none"` ve ölçeklenmeyen çizgi kalınlığı kullanır; öğe esnetilince
  çizim de esner, çizgi kalınlığını korur.
- **Renk.** Paletin ilk rengi (`color` başka bir sırayı seçer, 0'dan başlar) ya da kendi rengin için `colors[0]`.
  Çizgi, alan, çubuklar ve işaret seri rengini kullanır (negatif çubuklar biraz daha soluk). Kazan / kaybet'te kazanç
  temanın iyi rengini, kayıp kötü rengini, beraberlik soluk bir rengi alır.
- **Hareket.** Çizgi ilk çizimde tabanından yükselir, yeni veriye dönüşür, bir değer eklenince ya da pencere kayınca
  (canlı akış) sola kayar; çubuklar büyüyerek gelir ve küçülerek gider (`animate`; hiçbiri için `false`).

## Prop'lar

- `data`, `y` — veri.
- `variant` — `"line"` (varsayılan), `"bar"` ya da `"winloss"`.
- `width`, `height` — px cinsinden boyut ya da `"100%"` gibi bir CSS uzunluğu (varsayılan 120 ve 32).
- `zero` — çizginin değer aralığına 0'ı katar (çubuklar her zaman katar).
- `area`, `dot` — çizginin altını doldur; son noktada işaret.
- `color`, `colors` — renk.
- `format` — erişilebilir özette kullanılan sayı biçimi.
- `title` — özetten önce okunan erişilebilir ad.
- `empty` — veri yokken erişilebilir metin (varsayılan "No data", çevrilir).
- `animate` — `true` (varsayılan), `false`, bir easing adı ya da seçenek nesnesi.

## Olaylar

Yok. Sparkline süs artı özet işi görür: üstüne gelme, tıklama ya da klavye davranışı yoktur. Değerleri incelemek
gerekiyorsa onu bir düğmenin / bağlantının içine koy ya da tam bir grafik kullan.

## Örnek

```tsx
import { Sparkline } from "march/charts";

function Watchlist() {
  let $prices = [101, 103, 102, 108, 107, 112, 111];
  const tick = () => { $prices = [...$prices.slice(1), $prices[$prices.length - 1] + (Math.random() * 6 - 3)]; };
  const results = [1, 1, -1, 1, 0, -1, 1, 1];
  return (
    <table>
      <tbody>
        <tr>
          <td>ACME</td>
          <td><Sparkline data={$prices} area width={140} height={36} title="ACME price" format={["number", 1]} /></td>
          <td><button on:click={tick}>Tick</button></td>
        </tr>
        <tr>
          <td>Sales by day</td>
          <td><Sparkline data={[4, 7, 3, 9, 6, 8, 5]} variant="bar" /></td>
        </tr>
        <tr>
          <td>Last 8 matches</td>
          <td><Sparkline data={results} variant="winloss" title="Match results" /></td>
        </tr>
      </tbody>
    </table>
  );
}
```

## Erişilebilirlik ve klavye

`<svg>`, `role="img"` taşır ve `aria-label`'ı `title` ile bir özetten oluşur: çizgi ve çubuklarda "N values, from ilk to
son, min, max" (çevrilmiş; sayılar `format` ile biçimlenir), kazan / kaybet'te "N wins, M losses". Odaklanamaz ve etkileşimi yoktur;
ekran okuyucu kullanıcıları özeti, görenler şekli alır. Her sparkline'a `title` ver ve yanında güncel sayıyı göster; çünkü
değersiz bir sparkline tek başına yetmez.

## Sık yapılan hatalar

- İki sparkline'ı yükseklikle karşılaştırmak: her biri kendi aralığına sığar (`zero` vermezsen), eşit görünen çizgiler çok
  farklı miktarlar olabilir.
- Verinin `y`'ye ya da zamana göre sıralanmasını beklemek: noktalar dizi sırasıyla, eşit aralıklı çizilir.
- `title`'ı unutmak: etiket neyi ölçtüğünü söylemeyen yalnızca bir sayı özeti olur.
