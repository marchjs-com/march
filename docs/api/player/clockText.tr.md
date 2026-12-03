`clockText(sec, hours?)`, bir oynatıcının saat metnidir: bir saatin altı için `"1:23"`, bir saatten sonra `"1:02:03"`. `TimeDisplay` ve `Seekbar` bunu kullanır; kendi etiketleriniz onlarla uyuşur.

## Ne zaman kullanılır

- Bir arama çubuğunun yanında, ipucunda ya da liste satırında özel zaman etiketi.
- Listedeki her zamanın aynı biçimde olması için saati zorlamak (`"0:09:30"`, `"1:02:03"`).
- Asla yukarı yuvarlanmayan döküm damgası için `stamp()` kullanın.

## Parametreler

- `sec`: saniye. Kesirler en yakın saniyeye yuvarlanır; negatif ya da sayı olmayan değerler 0 sayılır.
- `hours`: saat kısmını her zaman yazmak için `true`. Varsayılan olarak saat yalnız zaman gerektirdiğinde görünür.

## Dönüş değeri

Bir metin. `hours` yoksa `"m:ss"` ya da `"h:mm:ss"`; `hours` ile her zaman `"h:mm:ss"`, yani `clockText(570, true)`, `"0:09:30"`'dur. `stamp()` ile karşılaştırıldığında kesmek yerine en yakın saniyeye yuvarlar.

## Örnek

```tsx
import { clockText } from "march/player";

clockText(83); // "1:23"
clockText(3723); // "1:02:03"
clockText(570, true); // "0:09:30"

export const Row = (p: { title: string; length: number }) => (
  <li>{p.title} <small>{clockText(p.length, true)}</small></li>
);
```

## Sık yapılan hatalar

- Aynı listede `stamp()` ile karıştırmak: biri yuvarlar, diğeri keser; zaman bir saniye farklı olabilir.
- Milisaniye vermek: birim saniyedir.
