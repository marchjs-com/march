`accepts(file, accept)` tek bir soruyu yanıtlar: bu dosya, HTML `<input type="file" accept="...">` özniteliği gibi
yazılmış bir `accept` listesine uyuyor mu? `true` ya da `false` döndürür. `dropzone()` ve dosya bileşenleri, bırakılan ya
da seçilen dosyalardan hangilerini alıp hangilerini reddedeceğine bununla karar verir; dosya denetlediğiniz her yerde
siz de doğrudan çağırabilirsiniz.

## Ne zaman kullanılır

- Dosyaları kendiniz doğruluyorsanız (özel bir bırakma alanı, yapıştırma işleyicisi, yükleme kuyruğu) ve `<input accept>`
  ile aynı kuralı istiyorsanız: **accepts**.
- Bir bırakma alanı kuruyorsanız: `dropzone(el, { accept, onFiles, onReject })` kullanın; her dosya için zaten `accepts` çağırır.
- Boyut ya da içerik denetlemek istiyorsanız: `accepts` yalnızca dosyanın `name` ve `type` değerine bakar, baytlarına ya da boyutuna bakmaz.

## Parametreler

- `file`: isteğe bağlı `name` ve `type` alanı olan her şey: bir `File` ya da düz bir `{ name, type }` nesnesi.
- `accept`: virgülle ayrılmış liste. Her öğe şunlardan biri olabilir:
  - noktayla başlayan uzantı, `".pdf"`: dosya adı bununla bitiyorsa eşleşir;
  - joker tür, `"image/*"`: dosyanın MIME türü `image/` ile başlıyorsa eşleşir;
  - tam MIME türü, `"text/csv"`: tür aynıysa eşleşir.

  Öğeler kırpılır ve büyük / küçük harfe bakılmadan karşılaştırılır. `null`, `undefined`, boş ya da yalnız boşluktan oluşan
  liste her dosyayı kabul eder.

## Dönüş değeri

Liste boşsa ya da en az bir öğe eşleşiyorsa `true`, aksi halde `false`. Öğelerden birine uyması yeter (liste VE değil, VEYA'dır).

## Örnek

```ts
import { accepts } from "march/ui";

accepts({ name: "photo.JPG", type: "image/jpeg" }, "image/*");          // true
accepts({ name: "report.pdf", type: "application/pdf" }, ".pdf,.docx"); // true
accepts({ name: "data.csv", type: "" }, "text/csv");                    // false: no type to compare
accepts({ name: "data.csv", type: "" }, "text/csv,.csv");               // true: the extension catches it
accepts({ name: "any.bin" }, "");                                       // true: empty list takes all

// Filter a FileList coming from a paste event
const images = [...(e.clipboardData?.files ?? [])].filter((f) => accepts(f, "image/*"));
```

## Sık yapılan hatalar

- İşletim sisteminin etiketlemediği biçimlerde yalnız MIME türüne güvenmek. Tarayıcılar `.csv`, `.md` ya da bilinmeyen
  uzantılar için `file.type` değerini sık sık boş bırakır; uzantıyı da yazın (`"text/csv,.csv"`).
- Bunu güvenlik önlemi saymak. Ad ve tür istemciden gelir ve taklit edilebilir; sunucuda da denetleyin.
- Listeye `"*.pdf"` gibi bir joker uzantı yazmak: `".pdf"` yazın.
