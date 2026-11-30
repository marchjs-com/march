`col`, `DockLayout` için hazır düzen ağacında **dikey bölme** yazar: çocukları yukarıdan aşağıya üst üste dizilir.
Bileşen değil, küçük bir yardımcıdır; düz veri (`TreeSpec`) üretir, henüz id ya da piksel boyutu yoktur. `Preset`'in
`tree` fonksiyonunda `row` ve `tabs` ile birlikte kullanılır.

## Ne zaman kullanılır

Bir hazır düzende alanlar alt alta olacaksa kullanılır; örneğin altında konsol bulunan bir editör. Alanlar yan yana ise
`row`, panelleri gerçekten tutan yapraklar için `tabs` kullanılır. Hazır düzenler dışında nadiren çağrılır: kaydedilmiş
bir düzen zaten tam bir `DockTree`'dir.

## Parametreler

`col(...items)` istediği sayıda `[ağırlık, çocuk]` çifti alır, yukarıdan aşağıya. `ağırlık` yüksekliğin göreli payıdır,
piksel değildir: `[.7, a], [.3, b]` ile `[7, a], [3, b]` aynı şeydir. Düzen kurulurken (`fromTree`) ağırlıklar toplamı 1
olacak biçimde ölçeklenir. `çocuk`; `tabs(...)`, `row(...)` ya da başka bir `col(...)` olur.

## Dönüş değeri

`{ t: "col", kids, sizes }` biçiminde bir `TreeSpec`. DOM'da hiçbir şey oluşmaz ve verilen argümanlar değiştirilmez.

## Örnek

```ts
import { col, row, tabs } from "march/ui";

// Files on the left; on the right the editor above a console and a problems list.
const main = {
  title: "Main",
  tree: () => row(
    [0.25, tabs("files")],
    [0.75, col([0.7, tabs("editor")], [0.3, tabs(["console", "problems"], { active: "console" })])],
  ),
};
```

## Sık yapılan hatalar

- Çocuğu ağırlıksız vermek: her öğe `[ağırlık, çocuk]` çifti olmalıdır.
- `col` içine doğrudan `col` koymak: çalışır ama `normalize` onu düzleştirir; iç ağırlıklar üstekinin payıyla çarpılır.
- `col`'u bir yerleşim bileşeni sanmak: yalnızca ağaç tarif eder; çizen `<DockLayout presets={...}>`'tur.
