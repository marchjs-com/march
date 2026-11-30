`glyphOf(ch, own?)`, DotMatrix'in 5×7 yazı tipinde bir karakterin nokta desenini döndürür: soldan sağa her sütun için
bir sayı olmak üzere 5 sayılık bir dizi; bit 0 en üst satır, bit 6 en alt satırdır. Açık bir bit yanan bir noktadır.
Örneğin `glyphOf("A")` sonucu `[0x7e, 0x11, 0x11, 0x11, 0x7e]`'dir: A'nın iki yanı ikinci satırdan aşağı yanar, ortadaki
sütunlar tepeyi ve ara çizgiyi yakar.

## Ne zaman kullanılır

DotMatrix'in yapı taşıdır; nokta vuruşlu metni başka bir yerde (canvas, Web Serial üzerinden bir LED şerit, favicon)
aynı harflerle çizmek ya da özel bir glifin nasıl çıktığını kontrol etmek isteyenler için dışa açılmıştır. Sayfada metin
göstermek için DotMatrix'in kendisini, bütün bir metni sütunlara çevirmek için `textColumns`'u kullan.

## Parametreler

- `ch` — tek bir karakter (hazır yazı tipi için tek bir UTF-16 kod birimi).
- `own` — isteğe bağlı özel glifler; DotMatrix'in `glyphs` olarak aldığı haritanın aynısı. Yazı tipinin önüne geçer.
  Her glif ya 5 karakterlik 7 metindir (boşluk ve `.` dışındaki her karakter yanar) ya da 5 sütun sayısıdır (yalnızca
  alt 7 bit kullanılır).

## Dönüş değeri

5 sayılık (0–127) yeni bir dizi. Arama sırası: `ch` için senin glifin, sonra yazdırılabilir ASCII (32–126), sonra ek
karakterler `ÇĞİÖŞÜçğıöşü°`. Geri kalan her şey içi boş bir kutu döndürür: `[0x7f, 0x41, 0x41, 0x41, 0x7f]`.

## Örnek

```ts
import { glyphOf } from "march/data";

const heart = { "♥": [".#.#.", "#####", "#####", ".###.", "..#..", ".....", "....."] };

// print a glyph as text, one row per line, to check its shape
function preview(ch: string): string {
  const cols = glyphOf(ch, heart);
  return Array.from({ length: 7 }, (_, row) => cols.map((c) => ((c >> row) & 1 ? "#" : ".")).join("")).join("\n");
}
preview("♥");
preview("Ş");
```

## Sık yapılan hatalar

- Diziyi satır olarak okumak: dizi 5 sütundur; satırlar bitlerdir.
- Özel glifi 7'den az metinle yazmak: eksik satırlar sönük kalır; hiçbir şey kaymaz ama çizmek istediğin alt
  uzantılar kesilebilir.
- Bütün bir metin vermek: bir kod biriminden uzun metin yazı tipinde yoktur ve kutu olarak döner (`own`'da anahtar
  değilse). Metinler için `textColumns` kullan.
