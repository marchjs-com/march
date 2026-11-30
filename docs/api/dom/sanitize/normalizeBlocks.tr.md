`normalizeBlocks()`, bir öğenin çocuklarını temiz bir blok listesine düzenler. Yapıştırılan ya da içe aktarılan içerik
dağınıktır: paragrafların yanında başıboş metin, üç kat iç içe `<div>` sarmalayıcıları, etiketler arasında boşluk, her
liste öğesinde bir `<p>`. `normalizeBlocks`'tan sonra kök yalnızca üst düzey bloklar içerir (paragraflar, başlıklar,
listeler, alıntılar, kod blokları, çizgiler); zengin metin editörlerinin ve `toMarkdown`'ın beklediği biçim budur.

## Ne zaman kullanılır

- `parseHtml` ya da `sanitizeNode`'dan sonra, düğümleri bir editöre koymadan ya da Markdown'a çevirmeden önce.
- Yapıştırmadan sonra bir editörün kökünde, yapıyı düzenli tutmak için.
- Tehlikeli içeriği kaldırmaz: önce temizle, sonra düzenle.

## Nasıl çalışır

`root`'u yerinde değiştirir ve döndürür. Çocuklara sırayla bakar:

- **Satır içi düğümler** (metin, `strong`, `a`, `br`…) bir diziye toplanır; bir blok ya da sona gelinince dizi tek bir
  `<p>` içine sarılır. Dizinin kenarlarındaki boş metin kırpılır, yalnızca boşluktan oluşan dizi hiçbir şey üretmez.
- **Kapsayıcılar** (`div`, `section`, `article`, `header`, `footer`, `figure`, `table`) düzleştirilir: çocukları
  kökün doğrudan çocuklarıymış gibi işlenir.
- **Listeler** (`ul`, `ol`): `li` olmayan çocuklar bir `li` içine sarılır, boş metin silinir, boş liste atılır. Liste
  dışındaki başıboş `li` kendi `ul`'sini alır.
- Blok içeren **`li` ve `blockquote`** (öğe başına bir `<p>`, iç içe div'ler), eski blokların arasına `<br>` konarak
  satır içi içeriğe düzleştirilir.
- **Başlıklar**: `opts.topHeading` verilirse, o düzeyin üstündeki başlıklar ona yükseltilir: `topHeading: 2`, `h1`'i
  `h2` yapar (kendi `h1`'i olan bir sayfa için).
- Diğer bloklar (`p`, `pre`, `hr`, başlıklar) olduğu gibi kalır.

## Parametreler

- `root` — düzenlenecek öğe ya da parça (yerinde değiştirilir).
- `opts.topHeading` — izin verilen en yüksek başlık düzeyi (1–6). Daha küçük numaralı başlıklar ona çevrilir.

## Dönüş değeri

Aynı nesne olan `root`.

## Örnek

```ts
import { parseHtml, normalizeBlocks } from "march/dom/sanitize";

const frag = parseHtml("<div>Hello <b>world</b><div><h1>Title</h1></div></div>\n<ul><li><p>one</p><p>two</p></li></ul>");
normalizeBlocks(frag, { topHeading: 2 });
// <p>Hello <strong>world</strong></p>
// <h2>Title</h2>
// <ul><li>one<br>two</li></ul>
```

## Sık yapılan hatalar

- Temizlemeden önce çalıştırmak: script'leri ya da nitelikleri silmez.
- `table`'ın korunmasını beklemek: zengin metin şemasında tablo olmadığı için tablolar içeriğine düzleştirilir.
- Canlı bir editörde her tuş vuruşunda çağırmak: çocukları yeniden kurar ve imleci kaydırır; yapıştırma, içe aktarma ya da
  bırakmadan sonra kullan.
