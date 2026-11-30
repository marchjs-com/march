`Counter`, canlandırılmış bir sayıdır. Bir ilk değerden başlar, görünüme girdiğinde hedefinize kadar sayar ve sonraki her
yeni hedefe kayarak geçer. Açılış sayfasındaki büyük rakamlar ("12.500 ekip", "%99,9 çalışma süresi", "48 €") basılı değil,
canlı hissettirir. Sayıyı ziyaretçinin diline göre biçimlendirir (gruplama, ondalık, para birimi, yüzde, kısa "12K") ve her
basamağı kilometre sayacı gibi döndürebilir.

## Ne zaman kullanılır

- Animasyonla gelmesi ya da bir değeri izlemesi gereken öne çıkan bir rakam: **Counter**.
- Etiketli bir rakam satırının tamamı: `StatsBand` (Counter kullanır).
- Kendiliğinden büyüyen, canlı noktalı bir rakam ("çevrimiçi kişi"): `LiveCounter`.
- Yalnız biçimlendirmek istediğiniz, animasyonsuz bir sayı: `number` ya da `compact` borusu (`{$n | number}`).

## Nasıl çalışır

`Counter` bir kez çalışır ve isteğe bağlı bir ön ek, sayı ve isteğe bağlı bir son ek içeren `<span class="m-counter">`
çizer.

- **Ne zaman başlar.** `start="visible"` (varsayılan) en az %40'ı ekrana girene kadar bekler, sonra `from`'dan (varsayılan
  0) `value`'ya sayar. `start="now"` hemen sayar. Başlamadan önce `from` gösterilir.
- **Yeni değerler.** `value` bir sayı ya da erişimci olabilir (`value={$total}`). Değişince sayı bulunduğu yerden yeni
  değere kayar (`from`'dan yeniden başlamaz). `mode="roll"` ile değişen basamaklar döner.
- **Kipler.** `count` (varsayılan): sayı `duration` ms boyunca (varsayılan 1600) `easing` ile (varsayılan `"expo"`) sayar.
  `roll`: her basamak kilometre sayacı gibi döner (varsayılan 900 ms; değişmeyen basamaklar yerinde kalır). `none`: değer
  bir anda değişir.
- **Biçimlendirme.** Metni geçerli dille `formatCount` üretir: `format`, `Intl.NumberFormat` seçeneklerini alır
  (`{ style: "currency", currency: "EUR" }`, `{ style: "percent" }`, `{ notation: "compact" }`); `decimals` ondalık
  basamak sayısını sabitler (varsayılan 0; yani `decimals={1}` vermezseniz 99.9, "100" görünür). Dil değişirse sayı yeniden
  biçimlendirilir.
- **Azaltılmış hareket** sonuç değeri saymadan gösterir.
- `prefix` ve `suffix` sayının yanındaki herhangi bir içeriktir ("$", "+", " kullanıcı").
- Bileşen kaldırılınca animasyon iptal edilir.

## Prop'lar

- `value` (zorunlu) — hedef sayı ya da erişimci.
- `from` — saymaya başlanacak değer (varsayılan 0).
- `format`, `decimals` — yukarıdaki biçimlendirme.
- `prefix`, `suffix` — öncesine ve sonrasına içerik.
- `mode` — `"count"` (varsayılan), `"roll"` ya da `"none"`.
- `duration` — ms (`count` için varsayılan 1600, `roll` için 900). `easing` — bir hareket easing adı (varsayılan `"expo"`).
- `start` — `"visible"` (varsayılan) ya da `"now"`.
- `class` — köke ek sınıf.

## Örnek

```tsx
import { Counter } from "march/landing";

function Numbers() {
  let $teams = 12500;
  return <ul class="figures">
    <li>
      <Counter value={$teams} suffix="+" />
      <span>teams</span>
    </li>
    <li>
      {/* 99.9 needs one decimal, otherwise it would round to 100 */}
      <Counter value={99.9} decimals={1} suffix="%" />
      <span>uptime</span>
    </li>
    <li>
      <Counter value={48} format={{ style: "currency", currency: "EUR" }} mode="roll" />
      <span>per month</span>
    </li>
    <li><button on:click={() => { $teams += 250; }}>Add 250 teams</button></li>
  </ul>;
}
```

## Erişilebilirlik ve klavye

Hareket eden basamaklar yardımcı teknolojilerden gizlenir; son değerin görsel olarak gizli bir kopyası bir kez okunur, bu
yüzden ekran okuyucular sayımın her adımını duyurmaz. Odaklanılacak bir şey yoktur.

## Sık yapılan hatalar

- `decimals`'ı unutmak: değerler varsayılan olarak ondalık basamaksız gösterilir.
- `format`'ın metin olmasını beklemek: o, `Intl.NumberFormat` için bir seçenek nesnesidir.
- Ekran dışındayken sayımın başlamasını beklemek: `start="visible"` ile sayı görülene kadar bekler; zaten görünürde olan ya
  da hemen çalışmasını istediğiniz sayaç için `start="now"` kullanın.
- Sık yenilenen bir tablo satırında aynı sayıyı göstermek: kayma her değişimde çalışır; orada `mode="none"` kullanın.
