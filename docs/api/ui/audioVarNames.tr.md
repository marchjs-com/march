`audioVarNames(vars)` tek bir soruyu yanıtlar: bir `AudioReactive`'in `vars` prop'u verildiğinde beş okumanın her biri
(`level`, `bass`, `mid`, `treble`, `peak`) hangi CSS özel değişkenine yazılır? AudioReactive bunu her okumada çağırır;
dışa açılmasının nedeni, AudioReactive'in yanında çalışan kodun (bir stil üreteci, bir test, aynı değişkenleri okuyan
bir bileşen) adları kuralları kopyalamadan aynı biçimde çözebilmesidir. Sıradan uygulama kodunda pek gerekmez:
istediğin `vars` değerini AudioReactive'e yaz, CSS'te o adları oku.

## Parametreler

- `vars` — `vars` prop'unun aldığı değerin aynısı ya da onu döndüren bir erişimci:
  - `undefined`: her okuma varsayılan adıyla, `--m-level` … `--m-peak`.
  - `["level", "bass"]` gibi bir liste: listedeki okumalar varsayılan adlarıyla; diğerleri yazılmaz.
  - `{ level: "--talk", peak: false }` gibi bir nesne: metin o okumanın adını değiştirir (başında `--` olmayan ada
    eklenir: `"talk"` → `--talk`), `false` onu dışarıda bırakır, anılmayan okuma varsayılan adını korur.

## Dönüş değeri

Beş anahtarın hepsini içeren bir nesne. Her değer CSS değişkeninin adıdır; o okuma yazılmıyorsa `null`.

## Örnek

```ts
import { audioVarNames } from "march/ui";

audioVarNames(undefined);
// { level: "--m-level", bass: "--m-bass", mid: "--m-mid", treble: "--m-treble", peak: "--m-peak" }
audioVarNames(["level"]);
// { level: "--m-level", bass: null, mid: null, treble: null, peak: null }
audioVarNames({ level: "talk", peak: false });
// { level: "--talk", bass: "--m-bass", mid: "--m-mid", treble: "--m-treble", peak: null }
```

## Sık yapılan hatalar

- Listenin ad değiştireceğini sanmak: liste yalnız okumaları seçer; ad değiştirmek için nesne biçimini kullan.
- Nesne biçiminin anılmayan okumaları koruduğunu unutmak: `{ level: "--talk" }` diğer dördünü de varsayılan
  adlarıyla yazar. Dışarıda bırakmak için onlara `false` ver.
