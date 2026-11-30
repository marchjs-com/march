`etag(stat)`, bir dosyanın `FsStat` bilgisinden "sürüm etiketini" verir: dosyanın içeriği değiştikçe değişen kısa bir
metin. Bir dosyayı okurken gördüğünüz etiketi saklar, sonra karşılaştırarak bu arada başkasının dosyayı değiştirip
değiştirmediğini anlarsınız.

## Ne zaman kullanılır

- Hangi sürümü yüklediğini hatırlaması gereken bir editörde: `const tag = etag(await fs.stat(path))`.
- Dosya değişmediyse yazmak için etiketi `saveChecked(fs, path, data, tag)` çağrısına vermek.
- Baytları okumadan, diskteki dosyanın açtığınız kopyadan farklı olup olmadığına karar vermek.

## Nasıl çalışır

Sağlayıcı stat sonucuna bir `etag` koyduysa (bellek ve IndexedDB koyar) `etag` onu döndürür. Koymadıysa değişiklik
zamanı ile boyuttan üretir (yuvarlanmış `mtimeMs` ve `size`, ikisi de 36'lık tabanda, `-` ile birleşik); klasör
sağlayıcıları (`localFs`, `opfsFs`) buna güvenir. `null` stat (dosya yok) `undefined` verir ve `saveChecked` bunu
"dosya henüz var olmamalı" diye okur. Etiket yalnızca eşitlik için karşılaştırılmak üzeredir; ayrıştırmayın ve farklı
sağlayıcıların etiketlerini birbiriyle karşılaştırmayın.

## Parametreler

- `st` — `fs.stat(path)` sonucu: bir `FsStat` ya da `null`.

`string | undefined` döner.

## Örnek

```ts
import { memoryFs, etag, saveChecked, readText } from "march/fs";

const fs = memoryFs({ "/a.txt": "one" });

// open the file and remember its version
const text = await readText(fs, "/a.txt");
const opened = etag(await fs.stat("/a.txt"));

// something else edits it
await fs.writeFile("/a.txt", "two");

// our save notices the conflict instead of overwriting
const res = await saveChecked(fs, "/a.txt", text + "!", opened);
if (!res.ok) console.log("changed elsewhere, theirs:", res.theirs && new TextDecoder().decode(res.theirs));
```

## Sık yapılan hatalar

- Etiketi bir değişiklik zamanı ya da içerik özetiyle karşılaştırmak: ikisi de değildir.
- `undefined` değerinin "yok" demek olduğunu unutmak: var olan bir dosyanın etiketi her zaman metindir.
