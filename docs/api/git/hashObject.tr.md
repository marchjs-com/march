`hashObject`, git'in bir nesneye vereceği kimliği hesaplar: nesnenin türü, boyutu ve baytlarının SHA-1 özeti; 40 onaltılık
karakter olarak yazılır. Git'te her şey bu kimlikle adreslenir (bir dosyanın içeriği, bir klasör listesi, bir commit);
dolayısıyla "bu içerik git'in elindekiyle birebir aynı mı?" sorusunu hiçbir şey saklamadan sormanın yolu budur.

## Ne zaman kullanılır

- Bir dosyanın bilinen bir blob kimliğine göre değişip değişmediğini kontrol etmek ya da içeriği yazmadan önce kimliğini
  hesaplamak: **hashObject**.
- Bir nesneyi gerçekten depoya yazmak: `repo.writeObject(type, data)`; özetler, sıkıştırır ve yazar.
- Güvenlik amaçlı özet (parola, indirme bütünlüğü): bu değil. Buradaki SHA-1, git'in kimlik düzenidir, güvenlik özelliği
  değildir; `crypto.subtle.digest("SHA-256", …)` kullan.

## Nasıl çalışır

Git ham baytları değil, başına bir başlık eklenmiş halini özetler: `"<tür> <uzunluk>\0"` + veri. `hashObject` bu başlığı
kurar, birleştirir ve SHA-1'i platformun Web Crypto'su ile hesaplar. Aynı baytlar farklı `type` ile farklı kimlik verir
(aynı baytlara sahip bir blob ile bir commit ayrı nesnelerdir). Sonuç komut satırındaki `git hash-object` ile aynıdır;
yani burada hesaplanan kimlikler her depodaki kimliklerle örtüşür. Web Crypto eşzamansız olduğu için fonksiyon da
eşzamansızdır.

## Parametreler

- `type: ObjectType`: `"blob"` (dosya içeriği), `"tree"` (klasör listesi), `"commit"` ya da `"tag"`.
- `data: Uint8Array`: nesnenin içerik baytları (başlıksız).

## Dönüş değeri

`Promise<string>`: 40 karakterlik küçük harfli onaltılık kimlik.

## Örnek

```ts
import { hashObject } from "march/git";

const utf8 = (s: string) => new TextEncoder().encode(s);

// Same as `echo -n "hello" | git hash-object --stdin`
const oid = await hashObject("blob", utf8("hello"));
console.log(oid);   // "b6fc4c620b67d95f953a5c1c1230aaab5db5a1b0"

// Has this file changed since the blob I saved earlier?
const same = (await hashObject("blob", utf8(editorText))) === savedOid;
```

## Sık yapılan hatalar

- Kayıtlı dosyadan farklı satır sonlarıyla (CRLF ve LF) metin özetlemek. Baytlar farklı olduğu için kimlikler farklı çıkar.
- String vermek. Veri bayttır: önce `TextEncoder` ile kodla.
- Kimliğin dosya adına ya da kipe bağlı olmasını beklemek. Blob kimliği yalnızca içeriktir; ad ve kip tree'de durur.
