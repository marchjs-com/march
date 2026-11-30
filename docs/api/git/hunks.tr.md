`hunks`, bir metnin iki sürümünü karşılaştırır ve farkları hunk'lara gruplar: her biri çevresinde birkaç değişmemiş
bağlam satırı olan küçük değişiklik blokları. Diff görünümünün çizdiği ve hunk staging'in birim olarak kullandığı biçim
budur ("bu bloğu hazırla, şunu bırak"). Birbirine yakın değişiklikler tek hunk'ta birleşir; çıktı `git diff` çıktısı gibi
okunur.

## Ne zaman kullanılır

- Diff görünümü, inceleme paneli ya da "hunk'ı hazırla / geri al" düğmesi: **hunks**. Buradaki `i` indeksi,
  `applyHunks` ve `repo.stageHunks` fonksiyonlarının `pick(i)` olarak aldığı değerdir.
- Yalnızca yamanın metni: **unifiedDiff** (içeride `hunks`'ı o çağırır).
- Değişmeyenler dahil her satır, gruplamasız: **diffLines**.

## Nasıl çalışır

Fonksiyon iki metni `splitLines` ile böler, `diffLines` çalıştırır ve düzenlemeleri gezer. Hunk, ilk değişiklikten
`context` satır önce başlar. Sonraki değişiklik `2 * context` değişmemiş satırdan daha yakınsa aynı hunk'a katılır;
değilse hunk, `context` satır sonra kapanır. Aynı metinler `[]` verir. Eşzamanlı ve saftır; dosya okumaz.

## Parametreler

- `oldText: string`: önceki metin.
- `newText: string`: sonraki metin.
- `context = 3`: her değişikliğin çevresinde tutulan değişmemiş satır sayısı. `0` yalnızca değişen satırları verir.

## Dönüş değeri

Dosya sırasında `Hunk[]`. Her hunk şunları taşır:

- `oldStart`, `oldLines`: eski metindeki aralık; `@@ -oldStart,oldLines @@` gibi 1'den başlar. `oldLines` 0 ise (bağlamsız
  saf ekleme) `oldStart`, eklemeden önceki satırdır.
- `newStart`, `newLines`: yeni metin için aynısı.
- `lines: HunkLine[]`: her biri `{ op, text, a?, b? }`; `op` `" "` (bağlam), `"-"` (silinen) ya da `"+"` (eklenen)
  olur, `text` `"\n"`'ini korur, `a` eski satırlardaki, `b` yeni satırlardaki sıfır tabanlı indekstir (`-` yalnız `a`,
  `+` yalnız `b` taşır).

## Örnek

```ts
import { hunks } from "march/git";

const before = "a\nb\nc\nd\ne\nf\ng\nh\n";
const after = "a\nB\nc\nd\ne\nf\ng\nh\ni\n";

const list = hunks(before, after, 1);
for (const [i, h] of list.entries()) {
  console.log(`hunk ${i}: -${h.oldStart},${h.oldLines} +${h.newStart},${h.newLines}`);
  for (const l of h.lines) console.log(l.op + l.text.trimEnd());
}
// hunk 0: -1,3 +1,3   then a / -b / +B / c
// hunk 1: -8,1 +8,2   then  h / +i
```

## Sık yapılan hatalar

- `oldStart`'ı sıfır tabanlı sanmak. 1'den başlar; satır indeksleri `HunkLine.a` / `b` alanlarındadır.
- Bağlamı büyütüp aynı hunk sayısını beklemek. Daha çok bağlam komşu hunk'ları birleştirir.
- Büyük, üretilmiş dosyalarda her tuş vuruşunda yeniden hesaplamak. Sonucu revizyon çifti başına önbelleğe al.
