`BeforeAfter`, bir şeyin iki sürümünü üst üste koyar ve ziyaretçiye sürükleyebileceği bir ayırıcı verir; böylece biri
diğerine silinerek geçilir: rötuştan önce ve sonra bir fotoğraf, eski ve yeni bir arayüz, yavaş ve hızlı bir grafik. Bir
farkı iki ayrı resimden daha hızlı gösterir, çünkü göz aynı pikselleri karşılaştırır.

## Ne zaman kullanılır

- Görsel bir önce / sonra: resimler, ekran görüntüleri, iki küçük taslak, iki grafik: **BeforeAfter**.
- Satır satır, veri olarak karşılaştırılacak iki şey: `HonestCompare`.
- Tıkla ya da sekmeyle iki görünüm arasında geçiş: `Tabs` ya da `SegmentedControl`.

## Nasıl çalışır

`BeforeAfter` bir kez çalışır. `after` katmanını, üstüne ayırıcıya kadar kırpılmış `before` katmanını, isteğe bağlı köşe
etiketlerini ve bir tutamacı (`role="slider"`) çizer. İç bir sayı, `0`–`100`, ayırıcının başlangıç tarafından ölçülen
konumudur; katmanlar onu bir CSS değişkeniyle izler, yani sürüklemek yalnız bu değişkeni günceller.

- **Sürükleme.** Alanın herhangi bir yerine basmak ayırıcıyı oraya taşır ve sürüklemeyi başlatır; tutamaç odak alır.
  `follow` ile ayırıcı, bir *fare* işaretçisi alanın üzerindeyken basmadan da onu izler (dokunmatik işaretçiler yine
  basmayı gerektirir).
- **Klavye.** Odaktaki tutamaçta ok tuşları ayırıcıyı `step` yüzde (varsayılan 1) kaydırır; Shift ya da Page tuşları on
  adım kaydırır; Home ve End 0 ve 100'e atlar. Sağdan sola yazıda Sol / Sağ yer değiştirir.
- **Yön.** `horizontal` (varsayılan): ayırıcı dikeydir ve yatayda kayar, `before` tarafı başlangıç tarafıdır. `vertical`:
  ayırıcı yataydır ve aşağı kayar, `before` üsttedir. Yatay kip RTL'de aynalanır.
- **Denetim.** `value` konumu belirler (sayı ya da erişimci, varsayılan 50); değişince ayırıcı onu izler. `onChange(n)`
  ziyaretçinin her hareketinden sonra (`value` ile yaptığınız değişiklikler için değil), bir ondalığa yuvarlanmış sayıyla
  çağrılır.
- **İpucu.** Alanın yarısı ilk kez görünüme girince ayırıcı bir kez sallanarak oynayabildiğini gösterir (`hint={false}`
  kapatır; azaltılmış hareket ve daha önceki bir dokunuş bunu atlar).
- **Etiketler.** `beforeLabel` ve `afterLabel` köşelerdeki küçük rozetlerdir; ayırıcı kendi tarafına yaklaşınca (%14'ün
  altı ya da %86'nın üstü) solar.
- `before` / `after` olarak verilen metin ya da sayı ortada büyük yazı olarak çizilir (hızlı bir taslak); başka bir şey
  katmanın içeriği olur (görsel, düğüm, bileşen).

## Prop'lar

- `before`, `after` (zorunlu) — iki katman.
- `beforeLabel`, `afterLabel` — köşe etiketleri.
- `value` — yüzde olarak konum (varsayılan 50). `onChange` — ziyaretçi hareketleri.
- `orientation` — `"horizontal"` (varsayılan) ya da `"vertical"`. `follow` — fare işaretçisini izle.
- `hint` — ilk görünümdeki sallanma (varsayılan true).
- `ratio` — alanın CSS `aspect-ratio` değeri, örneğin `"16 / 9"`; verilmezse alan katmanların yüksekliği kadardır.
- `label` — grubun ve tutamacın erişilebilir adı (varsayılan "Before and after"). `valueText` — slider'ın okunan değeri
  için `(value) => string` (varsayılan "40% before, 60% after").
- `grip` — yuvarlak tutamak: `true` (iki ok), `false` (yalnız çizgi) ya da kendi düğümünüz.
- `step` — yüzde olarak klavye adımı (varsayılan 1). `class` — köke ek sınıf.

## Örnek

```tsx
import { BeforeAfter } from "march/landing";

function Redesign() {
  let $pos = 50;
  return <section>
    <BeforeAfter
      ratio="16 / 9"
      value={$pos}
      onChange={(v) => { $pos = v; }}
      beforeLabel="2023"
      afterLabel="Today"
      label="Dashboard redesign"
      before={<img src="/img/dash-old.png" alt="The old dashboard" width="1600" height="900" />}
      after={<img src="/img/dash-new.png" alt="The new dashboard" width="1600" height="900" />}
    />
    <p>The divider is at {$pos}%.</p>
  </section>;
}
```

## Erişilebilirlik ve klavye

Kök bir `group`, tutamaç ise `aria-valuemin` 0, `aria-valuemax` 100, `aria-valuenow`, `aria-orientation` ve okunan bir
`aria-valuetext` ile bir `slider`'dır. Köşe etiketleri ekran okuyuculardan gizlenir (gerçek anlamı görsellerin `alt`
metnine ya da `label`'a koyun). Tutamaç Tab sırasındadır.

## Sık yapılan hatalar

- `ratio` vermeden iki katmana farklı en-boy oranı vermek: alan katmanların kendi yüksekliğini izler ve biri kırpılır.
  `ratio` verin ve görselleri aynı biçimde tutun.
- Kendiniz `value` değiştirince `onChange`'in çalışmasını beklemek: yalnız ziyaretçinin hareketlerini bildirir.
- Telefonda hareket etmenin tek yolu olarak `follow` kullanmak: dokunmatik işaretçileri yok sayar; sürükleme her zaman çalışır.
- `alt`'sız görseller: katmanlar içeriktir; ikisini de tarif edin.
