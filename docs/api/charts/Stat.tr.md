`Stat`, bir panonun sayı kutusudur: bir etiket ("Aylık gelir"), büyük ve biçimlenmiş tek bir değer ve bu değerin önceki
döneme göre nasıl değiştiği (ok ve yüzde ile). "Nasıl gidiyoruz, öncekinden iyi miyiz kötü müyüz?" sorusuna tek bakışta
cevap verir. İstersen değerin altına küçük bir eğilim çizgisi de çizer. Düz bir `<div>`'dir; bir `StatTile`
(etiketin altında değer) ve istersen bir `Sparkline`'dan oluşur; eksen, gösterge ya da veri tablosu gerekmez.

## Ne zaman kullanılır

- Değişimiyle birlikte tek bir başlık sayı (gelir, kayıt sayısı, gecikme): **Stat**.
- Yalnızca etiket ve değer, değişim ve eğilim yok: `march/data`'daki daha sade **StatTile**.
- Ayrıntılı okumak istediğin eğilim (eksenler, nokta başına ipucu, birden çok seri): **LineChart** ya da **AreaChart**.
- Bir hedefe doğru ilerleme (%0–100): delta değil, **Progress** ya da gösterge.

## Nasıl çalışır

`Stat` bir kez çalışır ve elementini döndürür. Her prop düz değer, sinyal ya da getter alır (`value={$income}`); yalnızca
ona bağlı metin, ok ya da çizgi güncellenir.

- **Delta.** `delta` verirsen (kesir: `0.12` = +%12) olduğu gibi kullanılır. Vermezsen, `value` ve `previous` ikisi de
  sayıysa `(value - previous) / |previous|` olarak hesaplanır. `previous` sıfır ya da yoksa delta yoktur ve ok çizilmez.
  Sayılar hoşgörülü okunur: `""`, `null` ve sayı olmayan metin "yok" sayılır.
- **Ok ve renk.** Ok pozitif deltada yukarı, negatifte aşağı, sıfırda yana bakar. Varsayılan olarak artış "iyi" (yeşil),
  azalış "kötü" (kırmızı) sayılır; düşük olanın iyi olduğu sayılarda (maliyet, bekleme süresi, hata oranı) `invert` bunu
  tersine çevirir. Sıfır değişim nötrdür. Metne işaret de yazılır; renk tek ipucu değildir.
- **Biçim.** `format` değeri, `deltaFormat` değişimin mutlak büyüklüğünü biçimler. İkisi de pipe adı (`"compact"`),
  `[pipe, ...args]` (`["money", "USD"]`) ya da `(v) => string` fonksiyonu alır. Varsayılanlar: `"number"` ve
  `["percent", 1]`.
- **Hareket.** Sayısal değer, gösterilen sayıdan yenisine sayarak gider; her karede biçimlenir ve hedefin ondalık
  sayısına yuvarlanır, yani yolda "1 234.5671" görmezsin. İlk değer 0'dan sayarak gelir; `animate={{ enter: false }}`
  bunu kapatır. Ok yönler arasında yumuşakça döner. `animate={false}` ya da azaltılmış hareket tercihi her değişimi
  anında gösterir.
- **Değer yok.** `value` `null` ya da `undefined` ise `empty` (varsayılan "—") görünür, sayma yapılmaz.

## Prop'lar

- `label` — değerin üstündeki metin.
- `value` — gösterilecek sayı (ya da metin). Sayılar `format` ile biçimlenir ve değişince sayılarak gider; diğer
  değerler olduğu gibi `format`'tan geçer.
- `previous` — önceki değer; `delta` verilmezse delta bundan hesaplanır.
- `delta` — kesir olarak değişim, +%6,8 için `0.068`. `previous`'tan önce gelir.
- `format` / `deltaFormat` — yukarıya bak.
- `invert` — azalış iyiyse `true`.
- `hint` — değişimden sonra kısa bir metin ("geçen aya göre"). Yalnızca delta varsa görünür.
- `empty` — değer yokken gösterilen (varsayılan "—").
- `spark` / `sparkY` — eğilim çizgisinin satırları ve her satırın sayısının anahtarı ya da getter'ı. `spark` dizi,
  sinyal ya da getter alır; `spark={$days}` ve `sparkY="orders"` satır başına bir nokta çizer.
- `icon` — `march/icons`'tan bir ikon nesnesi; etiketin yanında çizilir.
- `animate` — `true` (varsayılan, yay), `false`, bir easing adı ya da `{ duration, easing, delay, enter, update }`.
  Eğilim çizgisine de aktarılır.
- `class` — köke (`m-stat`) eklenen sınıflar.

## Örnek

```tsx
import { Stat } from "march/charts";
import { wallet } from "march/icons";

function Kpis(props: { income: number; lastMonth: number; days: { day: string; income: number }[]; wait: number }) {
  return <div class="kpis">
    {/* delta is computed from `previous`; the sparkline reads the `income` key of each row */}
    <Stat icon={wallet} label="Aylık gelir" value={props.income} previous={props.lastMonth}
      format={["money", "USD"]} spark={props.days} sparkY="income" hint="geçen aya göre" />
    {/* the delta is given directly, as a fraction */}
    <Stat label="Siparişler" value={1284} delta={0.068} />
    {/* lower is better: a decrease is shown in the good colour */}
    <Stat label="Ortalama bekleme" value={props.wait} delta={-0.12} invert format={(v) => `${v} dk`} />
  </div>;
}
```

## Erişilebilirlik ve klavye

Stat etkileşimli değildir, klavye davranışı yoktur. Ok süstür (`aria-hidden`); ekran okuyucu değişimden önce gizli bir
metinle "Up", "Down" ya da "No change" okur. Eğilim çizgisi, adı etiket olan ve değerlerini özetleyen bir görüntüdür.

## Sık yapılan hatalar

- Yüzdeyi tam sayı vermek: `delta={12}` +%1200 demektir. Delta kesirdir: `0.12`.
- Maliyette `invert` unutmak: düşen maliyet kırmızı aşağı okla görünür.
- `previous={0}` verip ok beklemek: sıfıra bölme atlanır, delta olmaz. `delta`'yı kendin ver.
- Sinyali bir kez okumak (`value={$n.peek()}`): kutu hiç güncellenmez; `$n` ver.
