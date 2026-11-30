`unifiedDiff`, tek bir dosyanın iki sürümü arasındaki farkı birleşik diff (unified diff) olarak yazar: `--- a/yol`,
`+++ b/yol`, `@@ -1,3 +1,4 @@` başlıkları ve boşluk, `-` ya da `+` ile başlayan satırlardan oluşan tanıdık metin. Masaüstü
git, `patch` ve kod inceleme araçları bu biçimi okur; bu yüzden kopyalanabilir bir yama görünümünde ya da bir mesajın
içinde bunu gösterirsin.

## Ne zaman kullanılır

- Yamanın metin hali (kopyala düğmesi, indirme, commit özeti): **unifiedDiff**.
- Kendin çizdiğin yapısal veri (renkli satırlar, hunk başına düğmeler): **hunks**.
- İki commit arasındaki tam fark: dosyaları `repo.changedFiles(a, b)` ile listele, her iki tarafı `repo.readAt` ile oku
  ve dosya başına bir kez `unifiedDiff` çağır.

## Nasıl çalışır

`hunks(oldText, newText, context)` çağrılır ve her hunk yazılır: `@@ -oldStart,oldLines +newStart,newLines @@` başlığı,
ardından `" "`, `"-"` ya da `"+"` önekli satırlar. Sonunda satır sonu olmayan satırın ardından, git'in yazdığı gibi,
`\ No newline at end of file` gelir. Çıktı yalnızca iki dosya satırıyla başlar; `diff --git` ya da `index` satırı yoktur.
Aynı metinler `""` döndürür; yani sonucun boş olup olmadığına bakabilirsin. Yol, verdiğin gibi iki tarafa da yazılır;
git biçimindeki `a/src/x.ts` için başına `/` koymadan ver.

## Parametreler

- `path: string`: `---` ve `+++` satırlarında görünen dosya adı.
- `oldText: string`: önceki metin.
- `newText: string`: sonraki metin.
- `context = 3`: her değişikliğin çevresindeki değişmemiş satır sayısı.

## Dönüş değeri

`string`: yama; hiçbir fark yoksa `""`.

## Örnek

```ts
import { unifiedDiff } from "march/git";

const patch = unifiedDiff("src/app.ts", "const a = 1;\nconst b = 2;\n", "const a = 1;\nconst b = 3;\n");
console.log(patch);
// --- a/src/app.ts
// +++ b/src/app.ts
// @@ -1,2 +1,2 @@
//  const a = 1;
// -const b = 2;
// +const b = 3;

// Offer it as a download in a page
const url = URL.createObjectURL(new Blob([patch], { type: "text/x-diff" }));
```

## Sık yapılan hatalar

- Yeni bir dosyanın `--- /dev/null` ile görünmesini beklemek. Başlık her zaman `a/yol` ve `b/yol` yazar; eklenen dosya
  için `oldText` olarak `""` ver, başlık yine `a/yol` der.
- İkili (binary) dosyalarda kullanmak. Yalnızca metinle çalışır.
- Boş string'i hata saymak: "fark yok" demektir.
