`deflate`, baytları zlib akışına sıkıştırır; git'in sakladığı her nesne için kullandığı biçim budur. Tarayıcının (ve
Node'un) yerleşik `CompressionStream`'ini sarar; yani indirilecek kendi sıkıştırma kodumuz yoktur.

## Ne zaman kullanılır

Git'in kendi dosyalarını yazan kod için (`.git/objects/xx/…` altındaki gevşek nesneler) dışa açılmış, içsel bir yapı
taşıdır. Uygulama kodunda ihtiyaç duymazsın: `repo.writeObject(type, data)` bir nesneyi tek çağrıda özetler, sıkıştırır ve
saklar; `push` da pack'ini senin için kurar. Kendi verini sıradan biçimde sıkıştırmak için `CompressionStream`'i
doğrudan ya da uygulamanın kendi dosya biçimlerini kullan.

## Nasıl çalışır

Baytlar `new CompressionStream("deflate")` içinden geçirilir; adına rağmen bu zlib biçimini üretir (2 baytlık başlık,
DEFLATE verisi, Adler-32 sağlaması), tam olarak git'in okuduğunu. Fonksiyon sonucu tek bir `Uint8Array`'e toplar.
Eşzamansızdır, platformun varsayılan sıkıştırma düzeyini kullanır ve sonucun tamamını bellekte tutar.
`CompressionStream` olan bir çalışma ortamı gerekir (güncel tüm tarayıcılar ve Node 18+). Karşılığı olan okuyucu
`inflate`'tir.

## Parametreler

- `data: Uint8Array`: sıkıştırılacak baytlar.

## Dönüş değeri

`Promise<Uint8Array>`: zlib akışı. `inflate(result).data` özgün baytları geri verir.

## Örnek

```ts
import { deflate, inflate, hashObject } from "march/git";

const content = new TextEncoder().encode("hello\n");
const oid = await hashObject("blob", content);

// A loose object file is the zlib stream of "blob <size>\0<content>"
const header = new TextEncoder().encode(`blob ${content.length}\0`);
const file = await deflate(new Uint8Array([...header, ...content]));
await fs.mkdir(`/.git/objects/${oid.slice(0, 2)}`);
await fs.writeFile(`/.git/objects/${oid.slice(0, 2)}/${oid.slice(2)}`, file);

console.log(new TextDecoder().decode(inflate(file).data));   // "blob 6\0hello\n"
```

## Sık yapılan hatalar

- Yalnızca içeriği sıkıştırıp nesne diye saklamak: git başlık artı içeriği sıkıştırır.
- gzip çıktısı beklemek. Bu zlib'dir; gzip'in başlığı farklıdır.
- Binlerce küçük nesne için döngüde çağırmak; oysa `repo.writeObject` ya da bir pack işi doğru biçimde yapar.
