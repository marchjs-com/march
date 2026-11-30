`RadarChart` (örümcek ya da ağ grafiği de denir), bir şeyin birkaç ölçüsünü tek resimde karşılaştırır. Her ölçü
merkezden çıkan bir koldur; değer, kol boyunca bir uzaklıktır; değerleri birleştirmek seri başına bir kapalı şekil
verir. Güçlü ve dengeli bir profil büyük, yuvarlak bir şekildir; zayıf yön bir çukurdur. Yetenek profilleri, aynı
ölçütlerde ürün karşılaştırması ya da bir ekibin farklı alanlardaki puanları için, birkaç seri üst üste çizilerek kullanılır.

## Ne zaman kullanılır

- Bir ya da birkaç öğe için karşılaştırılabilir bir avuç ölçü (yaklaşık 5 ile 10): **RadarChart**.
- Öğeleri tek ölçüde karşılaştırmak: çubuk grafik; tek ölçünün zaman içindeki değişimi: çizgi grafik.
- Tek puan: **ProgressRing**; birkaç puan halka olarak: **RadialBarChart**.
- Üçten çok fazla seri: şekiller birbirini örter; süz (gösterge serileri açıp kapatır).

## Nasıl çalışır

`RadarChart` bir kez çalışır ve bir öğe döndürür; her prop düz değer ya da sinyal / fonksiyon alır.

- **Veri biçimi.** Kol başına bir *satır*, seri başına bir *sütun*. `x` kolun adı (varsayılan anahtar `"label"`), `y` seridir:
  bir anahtar, getter ya da bunların listesi (varsayılan `"value"`); her biri bir çokgen verir. `series` gösterge, araç ipucu
  ve tablo için görünen adlar verir: `y` ile sıralı bir liste, seri anahtarına göre nesne ya da tek bir ad.
  `{ skill: "Hız", ada: 8, bob: 6 }` gibi satırlarla `x="skill" y={["ada", "bob"]}` yazarsın. Kollar daireye eşit
  dağılır; ilki saat 12'de, saat yönünde gider.
- **Ölçek.** Varsayılan olarak her kol tek ölçeği paylaşır: dış çember `max`'tır (varsayılan tüm serilerin en büyük
  değeri). `scale="axis"` ile her kolun kendi ölçeği olur: dış çemberi, satırdan okunan `axisMax` (anahtar ya da getter)
  ya da yoksa kendi en büyük değeridir; `axisMax` vermek bu kipi açar. Ölçülerin birimleri farklıysa (km/s hız, kg ağırlık)
  kol başına ölçek kullan. Göstergeden bir seriyi gizlemek grafiği yeniden ölçeklemez. 0'ın altındaki değerler merkezde,
  çemberin üstündekiler çemberde çizilir.
- **Izgara.** `levels` halka (varsayılan 4), çokgen ya da daire (`gridShape`), kollarla birlikte; `grid={false}` gizler.
  `levelLabels` her halkanın değerini ilk kol boyunca yazar (yalnızca ortak ölçekte). `axisLabels` kol adlarını gösterir.
- **Şekiller.** `fill` dolu şekillerin opaklığıdır (varsayılan 0.22; `false` yalnız çizgi çizer), `dots` her değeri
  işaretler, `curve="smooth"` düz kenarlar yerine değerlerden geçen kapalı bir eğri çizer.
- **Gösterge.** İki ya da daha fazla seri varsa görünür; her öğe kendi şeklini açıp kapatır (şekil merkeze çekilir).
- **Üstüne gelme.** İmleci oynatmak, yönüne en yakın kolu seçer; araç ipucu o koldaki görünen her serinin değerini listeler
  (kol başına ölçek kipinde `değer / max` olarak).
- **Hareket.** Şekiller merkezden büyür, değerler değişince biçim değiştirir ve küçülerek gider (`animate`).

## Prop'lar

- `data`, `x`, `y`, `series` — veri (yukarıda).
- `max`, `scale`, `axisMax` — ölçek.
- `levels`, `gridShape`, `grid`, `levelLabels`, `axisLabels` — ızgara.
- `fill`, `dots`, `curve` — şekiller.
- `format` — araç ipucu, tablo ve halka değerleri için değer biçimi (varsayılan `"number"`). `xLabel` — gizli tablodaki
  eksen sütununun başlığı (varsayılan "Axis").
- `tooltip` — `true` (varsayılan), `false` ya da `(point) => content`.
- `legend`, `colors` (seri başına bir renk), `animate`, `title`, `description`, `empty`, `class`, `width` (kabı doldurur;
  ölçülene kadar 360 px), `height` (varsayılan 300), `export` — ortak grafik prop'ları.

## Olaylar

- `onSelect(point)` — kola tıklanınca ya da odaktaki kolda Enter / Space'e basılınca. `point`
  `{ index, datum, x, label, values, series, y }` biçimindedir: `values` her görünen seri anahtarını o koldaki değerine
  eşler; `series` / `y` görünen ilk seri ve değeridir.

## Örnek

```tsx
import { RadarChart } from "march/charts";

function Skills() {
  let $smooth = false;
  // One row per skill (a spoke), one field per person (a series)
  const skills = [
    { skill: "Speed", ada: 8, bob: 5 },
    { skill: "Accuracy", ada: 6, bob: 9 },
    { skill: "Teamwork", ada: 9, bob: 6 },
    { skill: "Creativity", ada: 7, bob: 8 },
    { skill: "Stamina", ada: 5, bob: 7 },
  ];
  return (
    <div>
      <label><input type="checkbox" checked={$smooth} on:change={(e) => ($smooth = e.currentTarget.checked)} /> Smooth</label>
      <RadarChart
        data={skills} x="skill" y={["ada", "bob"]} series={{ ada: "Ada", bob: "Bob" }}
        max={10} levels={5} levelLabels curve={$smooth ? "smooth" : "linear"}
        onSelect={(p) => console.log(p.label, p.values)}
        title="Skill profiles"
      />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

SVG `role="img"` taşır, `title` / `description` alır ve odaklanabilir. Ok tuşları, Home / End ve PageUp / PageDown
kollar arasında gezer (araç ipucu takip eder), Enter ya da Space seçer, Escape araç ipucunu gizler. Gizli bir tablo her
kolu her serinin değeriyle listeler. Gösterge öğeleri `aria-pressed` taşıyan düğmelerdir.

## Sık yapılan hatalar

- Ortak ölçekte farklı birimler: küçük birimli kollar merkeze çöker; `scale="axis"` kullan ya da değerleri normalleştir.
- Serileri satıra, ölçüleri sütuna koymak: grafik kol başına bir satır ister.
- Çok fazla kol ya da seri: resim gürültüye döner; okunabildiği kadarını tut.
- Alanı değer sanmak: kol sırası değişirse şeklin alanı değişir; alanları değil kolları karşılaştır.
