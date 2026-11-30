`mountFs(table)`, birkaç dosya sistemini tek bir ağaçta birleştirir. Ona bağlama noktaları ve her birine hizmet eden
dosya sistemi tablosunu verirsiniz: `mountFs({ "/": project, "/vendor": zipOfLibs })`. Çağıranlar tek bir `FileSystem`
görür; her yol sahibi olan bağlamaya yönlendirilir.

## Ne zaman kullanılır

- Parçaları farklı yerlerde yaşayan bir projede: düzenlenebilir dosyalar `idbFs`'te, salt okunur kütüphaneler bir
  `zipFs`'te, üretilmiş klasör `memoryFs`'te.
- Seçilmiş bir disk klasörünü tarayıcıdaki geçici bir klasörle tek dosya ağacında göstermek için.
- Bir klasörü kendi başına bir dosya sistemi gibi göstermek için (proje içindeki bir depo) bağlama değil `subFs`
  kullanın.

## Nasıl çalışır

Her girdi bir bağlama yolunu bir dosya sistemine eşler. Bir yol **en uzun eşleşen önekli** bağlamaya gider ve ona göre
yeniden yazılır; böylece `/vendor/a.js`, zip içinde `/a.js` olur. `"/"` bağlaması vermezseniz kök olarak boş bir
`memoryFs()` eklenir.

- Bir bağlamanın üstündeki klasörün `readdir` sonucu bağlama noktasını klasör olarak gösterir (`/` listesinde
  `vendor` çıkar) ve o klasörün sahibinin tuttuklarıyla birleştirir. Bağlama noktasının `stat` sonucu, bağlama boş olsa
  bile klasör olarak cevaplanır.
- Tek bağlama içindeki `rename` normal taşımadır. İki bağlama arasında `copy` ve ardından kaynağı silmedir; bu yüzden
  atomik değildir ve daha yavaştır.
- `watch(path, cb)`, yolla kesişen her bağlamaya abone olur ve değişiklikleri bağlanmış yollarıyla bildirir.
- Sonucun `kind` değeri `"mount"` olur, `caps` yoktur; tek tek bağlamaların yetenekleri birleştirilmez ve salt okunur
  bir bağlama yazmaları kendi hatasıyla (örneğin `EROFS`) reddetmeye devam eder.

## Parametreler

- `table` — `Record<string, FileSystem>`: bağlama yolu (normalize edilir) → dosya sistemi.

`FileSystem` döner.

## Örnek

```ts
import { mountFs, idbFs, zipFs, memoryFs, readText, walk } from "march/fs";

const libsZip = new Uint8Array(await (await fetch("/libs.zip")).arrayBuffer());

const fs = mountFs({
  "/": idbFs("my-app"),          // the editable project
  "/vendor": await zipFs(libsZip), // libraries from a zip, mounted under /vendor
  "/tmp": memoryFs(),            // scratch space that vanishes on reload
});

console.log(await readText(fs, "/vendor/lib/index.js")); // read from the zip
await fs.writeFile("/tmp/out.txt", "build log");          // goes to memory
for await (const f of walk(fs, "/")) console.log(f.path); // one merged tree
```

## Sık yapılan hatalar

- Sahibinde üst klasörü olmayan bir yola bağlamak: listelerde yine görünür ama bağlama noktasının altındaki yazmalar
  bağlamaya gider.
- Bağlamalar arası taşımanın anlık ya da atomik olmasını beklemek.
- `fs.caps` okumak: bağlamada tanımsızdır; tek tek dosya sistemlerine sorun.
