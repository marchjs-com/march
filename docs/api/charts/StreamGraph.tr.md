`StreamGraph`, birkaç kategorinin toplamdaki payını zaman içinde, düz bir tabandan yığılmak yerine hareketli bir merkez
çizgisinin etrafında akan yumuşak katmanlar olarak gösterir. Tek tek sayılardan çok bütünün şekli önemliyse uygundur:
haberlerdeki konular, bir çalma listesindeki türler, yıl boyunca trafik kaynakları. Görünümü farklı varsayılanlara sahip
bir `AreaChart`'tır: katmanlar yığılıdır, taban katmanları olabildiğince düz tutmak için "dalgalanır", eğri yumuşaktır ve
değer ekseni yoktur. Kesin değerlere her zaman ipucundan ve gizli veri tablosundan ulaşılır.

## Ne zaman kullanılır

- Genel ritmin ve her konunun yükseliş-düşüşünün hikâye olduğu, zamana yayılmış çok sayıda kategori: **StreamGraph**.
- Sıfır tabanına ve değer eksenine göre okunması gereken yığılmış alanlar: `stacked` ile **AreaChart**.
- Birkaç serinin kesin karşılaştırması: **LineChart**; kategori başına değerler için çubuk grafik.
- Zaman içinde %100 payları: `offset="expand"` ile **StreamGraph** ya da aynı `offset` ile bir `AreaChart`.

## Nasıl çalışır

`StreamGraph` bir kez çalışır ve `AreaChart` ile aynı x/y motoruna devreder; bu yüzden her `AreaChart` prop'u çalışır ve
reaktif prop'lar reaktif kalır. Yalnızca birkaç varsayılan farklıdır ve getter'larla uygulanır; senin verdiğin sinyal
yine kazanır:

- `stacked` her zaman açıktır (kapatılamaz).
- `offset` varsayılanı `"wiggle"`. `"silhouette"` yığını yatay bir çizgiye ortalar; `"expand"` her x'i tam yüksekliğe
  uzatır, yani katman kalınlığı %100'ün payı olur.
- `curve` varsayılanı `"smooth"` (veriyi aşmayan eğri); `"step"` ve `"linear"` de çalışır.
- `grid` varsayılanı `"x"` (yalnız dikey çizgiler). Taban hareket ettiği için yatay çizgiler, `grid="both"` demedikçe
  çizilmez.
- `legend` varsayılanı `"bottom"`; gösterge öğeleri bir katmanı gizleyen düğmelerdir, diğerleri birbirine akar.
- `edges` her katmana bir çerçeve çizgisi ekler; olmadan katmanlar yalnızca yumuşak dolgudur.

Veri, x konumu başına bir satırdan oluşur ve her kategori bir sütundur: `x` x değerinin sütununu adlandırır (tarihler zaman
eksenine dönüşür), `y` kategori sütunlarını listeler; her AreaChart'ta olduğu gibi.

## Prop'lar

`AreaChart`'ın tüm prop'ları (`data`, `x`, `y`, `series`, `xType`, `xFormat`, `format`, `curve`, `markers`, `marks`,
`window`, `navigator`, `sync`, `zoom`, `tooltip`, `onSelect`, `export`, `colors`, `title`, `description`, `width`,
`height`, `animate`, …) ve ayrıca:

- `offset` — `"wiggle"` (varsayılan, katmanlar arası en az kayma), `"silhouette"` (ortalı) ya da `"expand"` (%100 payları).
- `edges` — `true` her katmana kenar çizgisi çizer (varsayılan `false`).

`stacked` bileşence sabitlenmiştir. `title` grafiğin erişilebilir adıdır; her zaman ver.

## Örnek

```tsx
import { StreamGraph } from "march/charts";

function Listening(props: { weeks: { week: string; pop: number; rock: number; jazz: number; rap: number }[] }) {
  let $edges = false;
  return <section>
    {/* weeks are text, so the x axis lists them as categories; y lists one column per layer */}
    <StreamGraph data={props.weeks} x="week" y={["pop", "rock", "jazz", "rap"]}
      series={["Pop", "Rock", "Caz", "Rap"]} edges={$edges} title="Ne dinledik" />
    <label><input type="checkbox" bind:checked={$edges} /> Katmanları çerçevele</label>
    {/* shares of 100 % instead of a floating stream */}
    <StreamGraph data={props.weeks} x="week" y={["pop", "rock", "jazz", "rap"]} offset="expand" title="Tür payları" />
  </section>;
}
```

## Erişilebilirlik ve klavye

SVG'nin başlığı ve açıklaması vardır; görünmez bir tablo her değeri listeler. Tab çizim alanına gider; ← ve → x
konumları arasında gezer, Enter seçer (`onSelect`'i çağırır) ve ipucu o x'teki tüm katmanları listeler. Gösterge öğeleri
`aria-pressed` taşıyan düğmelerdir. Bir katmanın üstüne gelince diğerleri solar. Hareket (katmanların merkezden yükselmesi,
veri değişince kabarıp incelmesi) hareket motorunda çalışır; `animate={false}` ve azaltılmış hareket her şeyi anında gösterir.

## Sık yapılan hatalar

- Değer ekseni beklemek: akış grafiğinde bilerek yoktur; kesin değerleri ipucundan oku ya da `AreaChart` kullan.
- `stacked={false}` vermek: yok sayılır; üst üste binen alanlar için `AreaChart` kullan.
- Az sayıda, birbirine benzer kategori için akış kullanmak: iki üç katmanda dalgalanma gürültü katar. Düz yığılmış alan kullan.
- Katman sırasının değerlere göre belirleneceğini sanmak: katmanlar `y`'nin sırasıyla yığılır; okunmasını istediğin sırayla
  yaz.
