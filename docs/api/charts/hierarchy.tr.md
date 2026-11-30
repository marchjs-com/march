`hierarchy`, iç içe veriyi (bir klasör ağacı, kategori ve alt kategorili bir bütçe) bir yerleşimin ihtiyaç duyduğu her şeyi
içeren düğüm ağacına çevirir: düğüm başına toplam değer, derinlik, ebeveyn ve benzersiz anahtar. Treemap ve güneş patlaması
grafikleri yerleşimlerini bundan kurar; kendi ağaç çizimlerinizde de kullanabilirsiniz.

## Ne zaman kullanılır

- Yapraklarında sayı olan `{ name, children: [...] }` biçimli veri: `hierarchy`.
- Sonra yerleştirin: **squarify** (dikdörtgenler, treemap) ya da **partition** (açılar, güneş patlaması); gezmek için
  **descendants**.
- İç içe olmayan düz satırlar: normal bir grafik ya da tablo.

## Nasıl çalışır

Tek bir kök satır ya da üst düzey satırlar dizisi verin (dizi, derinliği 0 olan boş yapay bir kökün çocukları olur).
Seçenekler bir satırda nereye bakacağını söyler; her biri bir özellik adı ya da fonksiyon olabilir:

- `children` (varsayılan `row.children`) — çocuk satırlar. Boş olmayan bir çocuk dizisi olmayan satır yapraktır.
- `value` (varsayılan `row.value`) — yaprağın sayısı. Sayı olmayanlar 0, negatifler 0'a sabitlenir.
- `label` (varsayılan `row.label`, yoksa `row.name`, yoksa `""`) — metin.
- `key` (varsayılan kökten itibaren etiketlerin yolu, `"World/Europe/France"`; üst düzey satır dizisi verildiyse yol satırdan başlar, `"Europe/France"`; etiket boşsa indeks geçer) — benzersiz olmalı; iki kardeş aynı etiketi
  taşıyorsa gerekir.

Düğüm `{ key, label, value, depth, datum, parent, children, branch }` biçimindedir. Ebeveynin `value`'su çocukların toplamıdır
(ebeveyn satırdaki sayı yok sayılır). `datum` özgün satırınızdır. `branch`, düğümün ait olduğu üst düzey dalın indeksidir;
grafikler renk seçerken kullanır, böylece bir dal tek tonda olur.

## Parametreler

- `data` — bir satır ya da satır dizisi.
- `o` — yukarıdaki gibi `{ children, value, label, key }`.

## Dönüş değeri

Kök `HNode`.

## Örnek

```ts
import { hierarchy, descendants } from "march/charts";

const root = hierarchy({
  name: "Budget",
  children: [
    { name: "Product", children: [{ name: "Design", value: 30 }, { name: "Build", value: 70 }] },
    { name: "Sales", value: 50 },
  ],
});

console.log(root.value); // 150
console.log(descendants(root).map((n) => `${n.label}=${n.value}`));
// ["Product=100", "Design=30", "Build=70", "Sales=50"]
```

## Sık yapılan hatalar

- Çocuğu olan satıra sayı yazıp sayılmasını beklemek: çocukların toplamıyla değiştirilir.
- Varsayılan anahtarla kardeşlerde aynı etiket: anahtarlar çakışır. `key` verin.
