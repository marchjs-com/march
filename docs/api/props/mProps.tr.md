`mProps(target, props)`, March'ın ortak `m:` prop'larını (`m:tip`, `m:can`, `m:color`, `m:reveal`…) zaten çizilmiş bir şeye
uygular. Neredeyse hiç elle yazmazsınız: JSX'e `m:` öznitelikleri koyduğunuzda derleyici `<Card m:tip="Open" />`
ifadesini sizin için `mProps(h(Card, …), { tip: "Open" })` çağrısına çevirir. Var olma nedeni, aynı prop'ların her yerel
öğede **ve** onlardan haberi olmayan bileşenlerde de çalışması ve aynısını `h()` ile düz JavaScript'ten de
yapabilmenizdir.

## Ne zaman kullanılır

- JSX ya da TSX'te: `m:` özniteliğini yazın; `mProps`'u derleyici çağırır. Siz çağırmayın.
- Öğeleri elle kuran kodda (`h(...)`, bir kütüphane, bir test): **mProps(h(...), { … })** çağırın.
- Yepyeni bir ortak prop istiyorsanız: **registerMProp**. Daha derinde çizilen bileşenlere prop vermek için:
  `m:parts` / **withParts**.

## Nasıl çalışır

`target`, `h()`'nin döndürdüğü şeydir ve `mProps` aynısını geri verir; sonucu doğrudan çizebilirsiniz:

- Bir **öğe**: her prop hemen uygulanır.
- Bir **bileşen çıktısı** (fonksiyon ya da dizi): prop'lar bileşenin kök öğelerine gider. Fonksiyon (`<If>` dalı gibi
  canlı bölge) izlenir: sarılır ve sonradan neyi çizerse prop'lar ona yeniden uygulanır. Dizi öğe öğe işlenir.
- Başka her şey (metin, `null`) olduğu gibi döner.

`props`, adları `m:` öneki **olmadan** taşıyan bir nesnedir. Bir değer fonksiyon olabilir; o zaman bir etki içinde
okunur ve okuduğu sinyaller değiştikçe prop güncellenir. Düz değer bir kez uygulanır. Adlar kayıt defterinden gelir:
`color`, `dir`, `lang`, `theme`, `sx`, `test`, `no-select`, `can`, `tip`, `reveal` ve `registerMProp` ile eklediğiniz
her şey. Bilinmeyen ad `March: unknown common prop m:<ad>` hatası fırlatır; yazım hataları sessiz kalmaz.

## Örnek

```ts
import { mProps } from "march/props";
import { h } from "march";
import { Card } from "march/ui";

// what `<Card m:tip="Open the project" m:can={() => user.canOpen} />` compiles to
const el = mProps(h(Card, { title: "Project" }), {
  tip: "Open the project",
  can: () => user.canOpen,       // a function: the element hides itself when it returns false
});
document.body.append(el as Node);
```

## Sık yapılan hatalar

- Anahtara öneki yazmak (`{ "m:tip": … }`): `{ tip: … }` kullanın. (Önekli biçim `h()` prop'larına aittir.)
- Fonksiyon yerine sinyalin değerini vermek (`can: $ok` bir kez okunur): canlı kalması için `can: () => $ok` yazın.
- Düz metin döndüren bir bileşene ulaşmasını beklemek: prop'ları yalnız öğeler alır.
