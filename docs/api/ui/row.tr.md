`row`, `DockLayout` için hazır düzen ağacında **yatay bölme** yazar: çocukları soldan sağa yan yana durur. `col` ve
`tabs` gibi küçük bir yardımcıdır; id ve piksel içermeyen düz veri (`TreeSpec`) döndürür.

## Ne zaman kullanılır

Çalışma alanının sütunları için kullanılır: dosya ağacı, editör, denetçi. Alanlar üst üsteyse `col`, panelleri tutan
yapraklar için `tabs` kullanılır. `Preset.tree` içinde çağrılır; kaydedilmiş bir düzen zaten tam bir `DockTree`'dir.

## Parametreler

`row(...items)` istediği sayıda `[ağırlık, çocuk]` çifti alır, soldan sağa. `ağırlık` genişliğin göreli payıdır:
`[1, a], [3, b]` ile `a` çeyreği alır. Ağırlıklar `fromTree` içinde toplamı 1 olacak biçimde ölçeklenir; piksel boyutlarını
sonra `computeRects` hesaplar ve her panelin en küçük genişliğini korur. `çocuk`; `tabs(...)`, `col(...)` ya da başka bir
`row(...)` olur.

## Dönüş değeri

`{ t: "row", kids, sizes }` biçiminde bir `TreeSpec`. Argümanlar değiştirilmez, DOM'a dokunulmaz.

## Örnek

```ts
import { DockLayout, row, col, tabs } from "march/ui";

const presets = {
  main: {
    title: "Main",
    tree: () => row([0.2, tabs("files")], [0.6, tabs(["a.ts", "b.ts"])], [0.2, col([0.5, tabs("outline")], [0.5, tabs("props")])]),
  },
};

export const Ide = () => <DockLayout panels={panels} presets={presets} persist="ide" />;
```

## Sık yapılan hatalar

- Ağırlığı unutmak: `tabs("files")` değil, `[0.25, tabs("files")]` yazılır.
- Tek çocuk: `normalize` tek çocuklu bölmeyi kaldırır; `row([1, tabs("x")])` yalnızca o gruptur.
- Boşlukları ağırlığa eklemek: alanlar arası boşluk sabit bir ölçüdür (`METRICS.gap`) ve önce düşülür.
