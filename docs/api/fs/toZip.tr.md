`toZip`, herhangi bir `FileSystem`'in bir klasörünü zip dosyasına paketler ve baytlarını döndürür. "Projeyi indir",
"Dışa aktar", proje paylaşma ya da yedek için kullanılır: sonuç her yerde açılan sıradan bir `.zip`'tir ve `zipFs`
onu geri okuyabilir.

## Ne zaman kullanılır

- Kullanıcıya projeyi indirtmek: **toZip**, sonra baytları `Blob`'a sarıp kaydettirin.
- Zip okumak: `zipFs` (ters yön).
- Dosya sistemleri arasında kopyalamak: `copy`; zip gerekmez.

## Nasıl çalışır

`toZip`, `dir`'i `walk` ile gezer ve her **dosya** için bir zip girdisi yazar. Klasörler girdi olarak yazılmaz; yani
boş klasör arşivde olmaz (içinde dosya olan klasör, dosyaların yollarından yeniden oluşur). Her dosya baştan sona
okunur; tarayıcıda `CompressionStream` varsa, dosya 64 bayttan büyükse ve sıkıştırılmış hali özgününden küçükse
deflate ile sıkıştırılır, değilse olduğu gibi saklanır. Adlar UTF-8'dir. Her şey bellekte kurulur ve tek bir
`Uint8Array` olarak döner; çok büyük projelerde hem dosyalar hem arşiv için bellek gerekir.

Girdi adları `dir`'e göredir: `toZip(fs, "/web")`, `/web/src/a.ts`'i `src/a.ts` olarak saklar.

## Parametreler

- `fs` — okunacak `FileSystem`.
- `dir` — paketlenecek klasör. Varsayılan `"/"`.
- `options.ignore` — `walk`'taki gibi `(path, isDir) => boolean`: atlanan yollar (ve atlanan klasörün içindekiler)
  dışarıda kalır. Projenin `.gitignore`'unun listelediklerini dışarıda bırakmak için `gitignore(text)` verin.
- `options.folder` — her şeyin altına konacak üst klasör adı (`"my-app"` → `my-app/src/a.ts`). Zip'i açan kişi
  dağınık dosyalar yerine tek düzgün klasör alır.

`Promise<Uint8Array>` döndürür.

## Örnek

```ts
import { idbFs, toZip, readText, gitignore } from "march/fs";

const fs = idbFs("my-project");

// Called from a "Download" button.
export async function download() {
  const skip = gitignore(await readText(fs, "/.gitignore").catch(() => ""));
  const bytes = await toZip(fs, "/", { ignore: (p, d) => p === "/.git" || skip(p, d), folder: "my-project" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/zip" }));
  a.download = "my-project.zip";
  a.click();
  URL.revokeObjectURL(a.href);
}
```

## Sık yapılan hatalar

- Arşivde boş klasör beklemek.
- `ignore` vermeyi unutup `node_modules` ve `.git`'i paketlemek.
- İndirme başladıktan sonra nesne URL'sini serbest bırakmamak; tüm arşiv bellekte kalır.
