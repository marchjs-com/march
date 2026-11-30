`diffLines`, iki satır dizisini karşılaştırır ve birincisini ikinciye çeviren en kısa düzenleme listesini döndürür:
hangi satırlar kalıyor, hangileri siliniyor, hangileri ekleniyor. `march/git` içindeki bütün diğer fark
fonksiyonlarının (`hunks`, `unifiedDiff`, `applyHunks`, `merge3`) altındaki motor budur. Kendi fark görünümünü
çiziyorsan ve gruplanmış hunk yerine ham, satır satır cevaba ihtiyacın varsa doğrudan kullanırsın.

## Ne zaman kullanılır

- Değişmeyen, silinen ve eklenen satırların tam listesi gerekiyorsa (yan yana görünüm, blame benzeri bir katman): **diffLines**.
- Diff görünümünün ve hunk hazırlamanın (staging) kullandığı, çevresinde bağlam satırları olan değişiklik blokları
  gerekiyorsa: **hunks**.
- Bir yamanın metni gerekiyorsa (`--- a/…`, `@@ … @@`): **unifiedDiff**.

## Nasıl çalışır

Girdi metin değil, satır dizisidir. Metni önce `splitLines` ile böl; böylece her satır `"\n"` karakterini taşır ve
sonunda satır sonu olmayan bir dosya, git'te olduğu gibi, olan dosyadan farklı sayılır. Algoritma Myers en kısa
düzenleme betiğidir. Çalışmadan önce ortak baş ve son kısımlar kırpılır, satırlar tamsayı olarak karşılaştırılır; bu
yüzden ortasından değişen büyük dosyalar da hızlıdır. Fonksiyon eşzamanlıdır ve hiçbir dosya sistemine dokunmaz.

## Parametreler

- `a: string[]`: eski satırlar.
- `b: string[]`: yeni satırlar.

## Dönüş değeri

Sıralı bir `Edit[]`. Her düzenleme `{ op, a, b }` biçimindedir:

- `op: "="`: satır iki tarafta da var; `a` eski dizideki, `b` yeni dizideki indeksidir.
- `op: "-"`: satır silindi; `a` eski indeksidir, `b` yeni dizide duracağı yerdir.
- `op: "+"`: satır eklendi; `b` yeni indeksidir, `a` eski dizide duracağı yerdir.

İndeksler sıfırdan başlar. Düzenlemeleri baştan sona okuyup `=` ve `-` için `a[e.a]`, `+` için `b[e.b]` alırsan eski ve
yeni tarafı yeniden kurarsın.

## Örnek

```ts
import { diffLines, splitLines } from "march/git";

const oldLines = splitLines("one\ntwo\nthree\n");
const newLines = splitLines("one\n2\nthree\nfour\n");

for (const e of diffLines(oldLines, newLines)) {
  // "=" lines exist on both sides, "-" only in the old text, "+" only in the new text
  const text = e.op === "+" ? newLines[e.b] : oldLines[e.a];
  console.log(e.op, text?.trimEnd());
}
// = one   - two   + 2   = three   + four
```

## Sık yapılan hatalar

- Dizi yerine bütün metni vermek. Önce `splitLines` ile böl; yoksa tek devasa bir satır elde edersin.
- Metni `text.split("\n")` ile bölmek. Bu satır sonunu atar, dolayısıyla eksik son satır sonu artık fark edilmez.
- Kelime ya da karakter düzeyinde değişiklik beklemek. Birim satırdır; tek karakterlik değişiklik satırın tamamını
  değiştirir.
