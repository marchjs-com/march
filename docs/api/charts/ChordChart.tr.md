`ChordChart`, bir grubun üyeleri arasındaki akışları tek bir daire üzerinde gösterir. Her üye (bir ülke, bir ekip, bir
departman) çemberin kenarında, alıp verdiği toplam kadar uzun bir yaydır. Şeritler ortadan geçip iki yayı birleştirir;
bir şerit her ucunda o yöne akan miktar kadar geniştir. Bir bakışta kimin en çok alışveriş yaptığını, kimin daha çok
gönderen ya da alan olduğunu ve hangi çiftlerin güçlü bağlı olduğunu görürsün. Tipik veri: ülkeler arası ticaret,
bölgeler arası göç, ekipler arası aramalar, sayfalar arası geçişler.

## Ne zaman kullanılır

- Tek bir üye kümesi içinde, her üyenin hem kaynak hem hedef olabildiği çoktan çoğa akışlar: **ChordChart**.
- Soldan sağa aşamalardan geçen akışlar (ziyaret → kayıt → ödeme): **SankeyChart**.
- Miktarı olmayan ilişkiler (kim kimi tanıyor): **NetworkGraph**.
- Toplamların düz karşılaştırması: çubuk grafik; bir bütünün parçaları: **PieChart**.

## Nasıl çalışır

`ChordChart` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır. Veri değişince yaylar
ve şeritler yeni açılarına döner; yeniler sıfırdan açılır, kaldırılanlar kapanır.

- **Girdi, seçenek 1: matris.** `matrix[i][j]`, `i` grubunun `j` grubuna verdiği miktardır. Kare olmalıdır; köşegen (bir
  grubun kendisine) serbesttir ve bir ilmek çizer. `names` üye adlarını matris sırasıyla verir (varsayılan "1", "2", …).
- **Girdi, seçenek 2: satırlar.** `data`, `{ source: "Ankara", target: "Izmir", value: 40 }` gibi akışların listesidir;
  `source`, `target` ve `value` alanları seçer (anahtar ya da getter). Üyeler ilk göründükleri sırayla (ya da `names`
  verdiysen onun sırasıyla) oluşur; aynı çiftin satırları toplanır. `data` verilirse `matrix` yok sayılır.
- Sıfır, negatif ve sayı olmayan miktarlar yok sayılır; hiç akışı olmayan üye çizilmez.
- **Yönsüz (varsayılan).** Yayın uzunluğu üyenin verdiklerinin toplamıdır. İki üye arasında tek şerit vardır; her
  ucunda o yöndeki miktar kadar geniştir (`i`'de `matrix[i][j]`, `j`'de `matrix[j][i]`). Araç ipucu iki yönü de yazar.
- **Yönlü** (`directed`). Yay, üyenin verdiğini ve aldığını taşır. Her akış kaynaktan hedefe kendi şeridini çizer ve
  hedefte okla biter. Grup araç ipucu "Out" ve "In" gösterir.
- **Renkler.** Şerit kaynağının rengini (`ribbonColor="source"`, varsayılan), hedefinin rengini (`"target"`) ya da daha
  çok veren ucun rengini (`"larger"`) alır. `colors` paleti değiştirir; girdi sırasıyla üye başına bir renk.
- **Üstüne gelme.** Bir yaya gelince o üyenin şeritleri öne çıkar, diğerleri soluklaşır.
- **Boyut.** `width` yoksa grafik kabını doldurur (ölçülene kadar 420 × 360); daire, adlara yer bırakarak sığabildiği
  kadar büyük olur.

## Prop'lar

- `matrix`, `names`, `data`, `source`, `target`, `value` — girdi (yukarıda).
- `directed` — oklu yönlü akışlar (varsayılan `false`).
- `padAngle` — yaylar arası boşluk, radyan (varsayılan 0.04).
- `thickness` — yay kalınlığı, px (varsayılan 14; yarıçapın üçte birini geçmez).
- `ribbonColor` — `"source"` (varsayılan), `"target"` ya da `"larger"`.
- `labels` — kenarda üye adları (varsayılan `true`).
- `ticks` — kenarda değer çentikleri: uygun adım için `true`, ya da değer biriminde adım olarak bir sayı (varsayılan
  `false`).
- `format` — çentikler, araç ipucu ve tablo için değer biçimi (varsayılan `"number"`).
- `tableLabels` — gizli tablonun başlıkları: `{ source, target, value }`.
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`.
- `legend` — varsayılan kapalı; `true` her üye için bir düğme gösterir. Üyeyi kapatmak onu kaldırır, daire diğerleri
  arasında paylaşılır.
- `animate`, `title`, `description`, `empty`, `class`, `colors`, `width`, `height`, `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — yaya ya da şeride tıklanınca ya da grafik odaktayken Enter / Space'e basılınca. `point.kind`
  `"group"` ya da `"ribbon"` olur; ayrıca `key`, `label`, `value` ve `back`; şeritte ek olarak `source`, `target` ve
  `data` kullandıysan `datum`. Yönsüz şeritte `value` `source → target`, `back` ters yöndür; yönlü grupta `value`
  verdiği, `back` aldığıdır.

## Örnek

```tsx
import { ChordChart } from "march/charts";

function Trade() {
  let $directed = true;
  // Who sells to whom (millions)
  const flows = [
    { from: "Turkey", to: "Germany", amount: 22 },
    { from: "Germany", to: "Turkey", amount: 31 },
    { from: "Turkey", to: "UK", amount: 14 },
    { from: "UK", to: "Germany", amount: 18 },
    { from: "Germany", to: "UK", amount: 25 },
  ];
  return (
    <div>
      <label>
        <input type="checkbox" checked={$directed} on:change={(e) => ($directed = e.currentTarget.checked)} /> Show direction
      </label>
      <ChordChart
        data={flows} source="from" target="to" value="amount" directed={$directed}
        ticks format={["compact"]} ribbonColor="larger" legend
        onSelect={(p) => p.kind === "ribbon" && console.log(p.source, "→", p.target, p.value)}
        title="Trade between three countries"
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları, Home ve End önce yaylarda sonra
şeritlerde gezer, Enter ya da Space etkin olanı seçer, Escape temizler; araç ipucu takip eder. Gizli bir tablo her
akışı listeler (Source, Target, Value).

## Sık yapılan hatalar

- Kare olmayan ya da uyumsuz `matrix`: `names` matris kadar uzun olmalı; yoksa eksik adlar "4", "5"… olur.
- Yayın yalnızca üyenin aldığını göstereceğini sanmak: yönsüz kipte yay, üyenin giden toplamıdır.
- "Akış yok" göstermek için negatif ya da sıfır değerli satır vermek: bu satırlar ince şerit olarak değil, hiç çizilmez.
- Toplamı çok küçük çok sayıda üye: yaklaşık 1 dereceden dar yayların etiketi kaybolur; en küçükleri grupla.
