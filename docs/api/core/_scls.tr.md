`_scls(el, value)` bir derleyici çıktı hedefidir: şablonun ortak etkisi içinden bir öğenin `class`'ını yazar; `_scl`'nin
iyileştiremediği class'lar içindir. Onu çağırmazsınız; JSX'te `class` yazarsınız.

## Derleyici ne zaman kullanır

`_scl` son metni hatırlar ve eşit yazımları atlar; bu yalnızca öğenin class'ını başka hiçbir şey değiştirmiyorsa geçerlidir.
Öğede ayrıca `sx` prop'u, `class:name`, bir `m:` ortak prop'u ya da dinamik class'ın yanında statik bir `class="…"`
varsa derleyici `_scls` üretir. O her zaman `setClass` çağırır, hafızası yoktur:

- metin olduğu gibi yazılır (öğede `sx` sınıfı yoksa);
- dizi doğru (truthy) öğelerini, nesne doğru anahtarlarını katar;
- `null` ve `undefined` boş class verir;
- öğenin `sx` sınıfları sona eklenir; böylece `class={…}` ile `sx={…}` birleşir.

## Nasıl çalışır

Tek satırdır: `setClass(el, value)`. Onu içeren etki şablonun ortak etkisidir; izlemeyi `_scls` değil o etki yapar. Diğer
biçimlerle karşılaştırın:

| yardımcı | kendi etkisi | son değeri hatırlar | kullanım |
|---|---|---|---|
| `_scl` | hayır | evet | tek başına metin class |
| `_scls` | hayır | hayır | `sx` ya da başka kaynaklarla karışık class |
| `_cls` | evet, fonksiyon değerler için | hayır | ortak etki dışında bağlanan class |

## Parametreler

- `el` — öğe.
- `value` — metin, dizi, nesne ya da null.

## Örnek

```tsx
export function Tag(props: { on: boolean }) {
  // class and sx on one element: compiled with _scls so the sx classes are kept
  return <span class={{ tag: true, on: props.on }} sx={{ px: 2 }}>New</span>;
}
```

## Sık yapılan hatalar

- Değeri falsy olan bir nesne anahtarının, başka yerde `class:name` ile eklenmiş class'ı kaldıracağını sanmak: `setClass`
  `class` özniteliğinin tamamını yeniden yazar. Aynı ad için tüm-class yazımı ile `class:name`'i karıştırmayın.
