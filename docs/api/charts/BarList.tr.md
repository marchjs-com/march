`BarList`, her satırında bir etiket, bir değer ve arkalarına çizilmiş bir çubuk olan sıralı bir listedir: en çok
ziyaret edilen sayfalar, ziyaretçiye göre ülkeler, en çok satan ürünler, en çok çalınan şarkılar. Okunacak eksen
yoktur: çubuk boyu büyüklüğü, sağdaki sayı tam değeri gösterir. Satırlar büyükten küçüğe sıralanır, ilk N'e
kesilebilir ve kullanıcının bir ögeyi açması isteniyorsa düğmeye dönüşür. Bir grafikten daha hafiftir ve telefonda da
okunaklı kalır.

## Ne zaman kullanılır

- Etiketli ve değerli, yukarıdan aşağı okunan bir "ilk N": **BarList**.
- Kategori başına birkaç seri, negatif değerler ya da eksen: **BarChart**.
- Ayrı işlerin %100'e doğru ilerlemesi: `sort={false}` ve `max={100}` ile bir BarList ya da iş başına **Progress**.
- Tek bir rakam: **StatTile** / **Stat**.

## Nasıl çalışır

`BarList` bir kez çalışır ve satırlardan oluşan bir `role="list"` çizer. Her satır, bir `<div>` ya da `onSelect` varsa
bir `<button>` taşıyan bir liste ögesidir; içinde bir SVG çubuk (`aria-hidden`), etiket (sığmazsa kayan bir
`OverflowText`) ve biçimlenmiş değer bulunur.

- **Ögeler:** `data`'daki her satır `{ key, label, value, datum, index }` olur; `label` `x`'ten (varsayılan
  `"label"`), `value` `y`'den (varsayılan `"value"`; liste verilirse ilki) gelir. Sayı olarak okunamayan değerler 0
  sayılır. Satırın anahtarı etiketidir; tekrarlanan etiket ayrı bir anahtar alır (etiket ve kaçıncı olduğu), yani iki "A" satırı iki satır olarak kalır.
- **Sıra ve kesme:** `sort={false}` değilse değere göre büyükten küçüğe sıralanır; sonra `limit` satıra kesilir.
- **Çubuk boyu:** `value / max × %100`; `max` varsayılan olarak gösterilen en büyük değerdir. Negatif değerler çubuk
  çizmez.
- **Canlı veri:** `data`, `sort`, `limit`, `max`, `format` ve `color` sinyal ya da erişimci olabilir. Değişimde
  genişlikler yeni değerlere dönüşür, sırası değişen satırlar yeni yerlerine kayar (FLIP); ayrılan satırlar (silinen ya
  da `limit` ile kesilen) küçülüp solarak gider. Ayrılan satır ekran okuyucudan gizlenir ve tıklama almaz.
- **Hareket** hareket motorunda çalışır: `animate={false}` ya da azaltılmış harekette atlar; genel hız ve duraklatma
  geçerlidir.

## Prop'lar

- `data` — satırlar: dizi, sinyal ya da dizi döndüren fonksiyon.
- `x` — satır etiketi: bir anahtar ya da getter. Varsayılan `"label"`.
- `y` — satır değeri: bir anahtar ya da getter (liste verilirse ilki kullanılır). Varsayılan `"value"`.
- `format` — değer biçimi: pipe adı (`"compact"`, `"percent"`), `[pipe, ...args]` ya da fonksiyon. Varsayılan
  `"number"`.
- `sort` — büyükten küçüğe. Varsayılan `true`.
- `limit` — yalnızca ilk N satırı göster (sıralamadan sonra).
- `max` — dolu bir çubuğun değeri. Varsayılan: gösterilen en büyük değer.
- `color` — çubukların palet sırası (0'dan başlar). Varsayılan 0. `colors` — CSS renkleri; ilki kullanılır.
- `title` — listenin erişilebilir adı (`aria-label`).
- `empty` — satır yokken gösterilir. Varsayılan "No data" (sayfanın diline çevrilir).
- `animate` — `true` (varsayılan yay), `false`, bir easing adı ya da `{ duration, easing, stagger, delay, enter, update,
  exit }`; `stagger` çubukları sırayla büyütür.
- `class` — köke eklenen sınıflar.

## Olaylar

`onSelect(item)` — her satırı düğme yapar; tıklanan satırın `{ key, label, value, datum, index, rank }` bilgisiyle
çağrılır. `rank` gösterilen listedeki 1'den başlayan yeri, `index` `data`'daki konumu, `datum` senin satırındır.

## Örnek

```tsx
import { BarList } from "march/charts";

type Country = { name: string; visitors: number; code: string };

function TopCountries(props: { rows: Country[]; open: (code: string) => void }) {
  let $all = false;
  return <section>
    <BarList
      data={props.rows}
      x="name"
      y="visitors"
      limit={$all ? undefined : 5}     // rows beyond the fifth shrink away when collapsing
      format="compact"
      color={2}
      title="Ülkeye göre ziyaretçi"
      animate={{ stagger: 40 }}
      onSelect={(r) => props.open((r.datum as Country).code)}
    />
    <button on:click={() => { $all = !$all; }}>{$all ? "İlk 5'i göster" : "Tümünü göster"}</button>
  </section>;
}

// progress of fixed tasks: keep the order, a full bar is 100
<BarList data={tasks} sort={false} max={100} format={(v) => `%${v}`} />
```

## Erişilebilirlik ve klavye

Liste `title` ile adlandırılan bir `role="list"`'tir; her satır, metni etiket ve biçimlenmiş değer olan bir
`listitem`'dır; okumak için çubuğa (süs) hiç gerek kalmaz. `onSelect` ile her satır gerçek bir `<button>`'dır: Tab ile
ulaşılır, Enter ve Boşluk çalıştırır, odak halkası görünür. Uzun etiketler üzerine gelince ve odakta kayarak görünür,
azaltılmış harekette durur.

## Sık yapılan hatalar

- Aynı etiketli iki satır okuyana aynı görünür: her satırın kendi anahtarı ve `rank`'ı vardır, seçim ve animasyon doğru
  çalışır ama etiketler tekrar gibi okunur. İnsanlar ayırt edecekse tekil yap (`"Paris (FR)"`).
- Birden çok seri beklemek: yalnızca ilk `y` kullanılır. Gruplu değerler için BarChart kullan.
- `max`'ı bazı değerlerden küçük vermek: o çubukların hepsi dolu görünür, aradaki fark kaybolur. `max`'ı boş bırak ya
  da gerçek en büyük değeri ver.
- `data`'yı yerinde değiştirmek: satırların yeniden sıralanıp kayması için yeni bir dizi ata.
- `color`'a tema belirteci vermek: bir palet sıra numarasıdır; CSS rengi için `colors` kullan.
