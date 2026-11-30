`memoryFs(files?)`, JavaScript belleğinde yaşayan bir dosya sistemi oluşturur. En basit sağlayıcıdır: hiçbir şey
kaydedilmez (yenileme onu boşaltır) ama anlıktır, her yerde (tarayıcı, test, worker) çalışır ve `watch` dahil bütün
`FileSystem` arayüzünü uygular.

## Ne zaman kullanılır

- Test ve demolarda: tek bir nesne sabitinde bir proje, tarayıcı izni yok.
- Geçici alan olarak: bir derleme çıktısı, açılmış bir arşiv, geçici çalışma kopyası.
- Sonradan `idbFs` (tarayıcıda kalıcı) ya da `localFs` (gerçek klasör) sağlayıcısına geçecek bir aracın bellek içi
  varsayılanı olarak; tüm sağlayıcıların yöntemleri aynıdır, kodun geri kalanı değişmez.
- Yenilemeden sonra da veri kalsın istiyorsanız `idbFs` ya da `opfsFs` kullanın.

## Nasıl çalışır

İçeride mutlak yol → düğüm (dosya baytları ya da klasör) eşlemesi ve bir izleyici listesi vardır. `files` içindeki
dosyalar üst klasörleriyle birlikte oluşturulur; anahtarlar başta eğik çizgiyle ya da çizgisiz yazılabilir (`"src/a.ts"`
ile `"/src/a.ts"` aynıdır), değerler metin (UTF-8 saklanır) ya da `Uint8Array` olur. `kind` değeri `"memory"`, `caps`
değeri `{ persistent: false, writable: true, watch: "native" }` olur.

- Yazma, eksik üst klasörleri oluşturur. Klasör için `readFile` `EISDIR` ile reddedilir; dolu klasörü `rm` ile silmek
  için `{ recursive: true }` gerekir.
- `watch(path, cb)`, `{ path, type: "add" | "change" | "remove" }` gruplarını alır; her mikro görevde bir kez iletilir.
  Bellekte her değişiklik bu nesneden geldiği için hiçbiri `external` işaretli olmaz.
- Her yazma kesin artan bir değişiklik zamanı alır; aynı milisaniyedeki iki yazma bile farklı etag üretir.
- `writeFile` verdiğiniz baytları kopyalar; `readFile` saklanan dizinin kendisini döndürür, bu yüzden onu yerinde
  değiştirmeyin.

## Parametreler

- `files` — isteğe bağlı başlangıç dosyaları: `Record<string, string | Uint8Array>`.

`FileSystem` döner.

## Örnek

```ts
import { memoryFs, readText, writeText, walk } from "march/fs";

const fs = memoryFs({
  "src/main.ts": "console.log('hi');",
  "README.md": "# Demo",
});

const stop = fs.watch!("/", (changes) => console.log(changes)); // [{ path: "/src/util.ts", type: "add" }]
await writeText(fs, "/src/util.ts", "export const one = 1;");

for await (const f of walk(fs)) console.log(f.type, f.path);
console.log(await readText(fs, "/README.md"));
stop();
```

## Sık yapılan hatalar

- Verinin yenilemeden sonra kalmasını beklemek; kalmaz.
- `readFile` ile dönen `Uint8Array` dizisini değiştirip dosyanın aynı kalmasını beklemek.
