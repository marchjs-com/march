`LiveCounter`, ziyaretçi izlerken büyüyen bir sayıdır: "Şu an HADİ'de 12.840 kişi". Atan bir canlı nokta, dönen
basamaklı sayı, bir etiket ve her artışta yükselen küçük bir "+3" baloncuğu içerir. Ona sunucunuzdan gerçek veri
verebilir ya da bir başlangıç değeri ve hız vererek düzenli bir büyümeyi taklit ettirebilirsiniz. Ürünü kullanımda
gösteren bir açılış sayfası öğesidir.

## Ne zaman kullanılır

- Canlı, ilerleyen bir rakam: çevrimiçi kullanıcılar, bugünkü siparişler, indirmeler: **LiveCounter**.
- Görünüme girince bir kez sayan ya da canlı süs olmadan bir değeri izleyen rakam: `Counter`.
- Sabit öne çıkan rakamlardan oluşan bir satır: `StatsBand`.
- Toplam yerine bir olay akışı: `LiveFeed`.

## Nasıl çalışır

`LiveCounter`, nokta, sayı (baloncuk katmanıyla) ve etiketi içeren bir kök çizer.

- **Gerçek veri.** `value` verin (sayı, sinyal ya da erişimci). Her değişiklik gösterilir.
- **Taklit edilen büyüme.** `value` yoksa `from` (başlangıç) ve `rate` (**dakika başına** ortalama artış) verin. Sayaç her
  `pause[0]`–`pause[1]` ms'de (varsayılan 1500 ile 4500) rastgele bir adım ekler; boyut öyle seçilir ki ortalama olarak
  dakikada `rate` kadar eklesin (bir adım en az 1). Yalnız sayaç ekrandayken çalışır. `value` verilmişse `rate` yok
  sayılır. `random` rastgele kaynağını değiştirir (testler için).
- **Basamaklar nasıl değişir (`effect`).** `"roll"` (varsayılan) kilometre sayacıdır: değişen her basamak döner, `Counter`
  üzerine kuruludur. `"none"` yalnız metni günceller. Ya da `march/motion/text` içinden bir metin animasyonu işlevi verin
  (`scramble`, `splitFlap`, `odometer`, `glitch`…); `effectOptions` ona aktarılır (örneğin `{ duration: 800 }`) ve sayan bir
  animasyon ayrıca `start` olarak önceki değeri alır.
- **Nokta.** `dot`: `true` (varsayılan, atan bir `StatusDot`), `false` ya da kendi düğümünüz; `dotColor` renk token'ıdır
  (varsayılan success).
- **Baloncuk.** Her artışta bir "+N" baloncuğu yükselir ve solar. `bubble`: `true` (varsayılan), `false` ya da kendi
  içeriğiniz için `(diff, text) => content`; `bubbleColor` onu renklendirir (varsayılan success).
- **Atış.** Sayı her artışta bir kez atar (`beat={false}` bunu durdurur).
- `format`, `Intl.NumberFormat` seçeneklerini alır; `prefix`, `suffix` sayının çevresine içerik ekler; `label` neyin
  sayıldığını söyler. Azaltılmış harekette sayı baloncuk, atış ve animasyon olmadan değişir.

## Prop'lar

- `value` ya da `from` + `rate` (+ `pause`, `random`) — sayının nereden geldiği.
- `label`, `prefix`, `suffix`, `format` — yazılanlar.
- `effect`, `effectOptions` — basamakların nasıl değiştiği.
- `dot`, `dotColor`, `bubble`, `bubbleColor`, `beat` — canlı süsler.
- `class` — köke ek sınıf.

## Örnek

```tsx
import { LiveCounter } from "march/landing";
import { splitFlap } from "march/motion/text";

function Presence() {
  // data from your server: the signal changes, the counter follows
  let $online = 842;
  return <section class="presence">
    <LiveCounter value={$online} label="people online" />

    {/* no data yet: simulate about 30 new sign-ups a minute, with a split-flap board */}
    <LiveCounter
      from={12840}
      rate={30}
      effect={splitFlap}
      dotColor="brand-orange"
      label="sign-ups so far"
    />
  </section>;
}
```

## Erişilebilirlik ve klavye

Ekran okuyucular etiketi ve son değeri okur; dönen basamaklar ve baloncuklar onlardan gizlenir, yani her adım
duyurulmaz. Nokta süstür. Odaklanılacak bir şey yoktur.

## Sık yapılan hatalar

- Taklit edilen sayacı gerçek bir istatistik gibi kullanmak: `rate` sayı uydurur. Demolar ve taslaklar için kullanın,
  yanıltabileceği yerde bunu belirtin; üretimdeki bir iddiada `value`'ya gerçek veri verin.
- `value` ve `rate`'i birlikte vermek: `rate` yok sayılır.
- `(el, options)` almayan bir metin animasyonu vermek: `effect`, `march/motion/text` içinden bir işlev bekler.
- Azalışlar için `bubble` beklemek: baloncuk ve atış yalnız artışlarda görünür.
