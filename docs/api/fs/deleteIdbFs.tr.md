`deleteIdbFs(name)`, `idbFs(name)` fonksiyonunun arkasındaki IndexedDB veritabanını içindeki tüm dosyalarla birlikte
kalıcı olarak siler. "Projeyi sil" düğmesi, sıfırlama ya da test sonrası temizlik için kullanılır.

## Ne zaman kullanılır

- Kullanıcının tarayıcıda oluşturduğu bir projeyi kaldırmak için (onay aldıktan sonra).
- Bir teste ya da demoya temiz sayfayla başlamak için.
- Dosya sistemini boşaltıp korumak istiyorsanız bunun yerine dosyalarını `fs.rm("/…", { recursive: true })` ile silin.

## Nasıl çalışır

`indexedDB.deleteDatabase("march-fs:" + name)` çağırır ve bekler. Tarayıcıda IndexedDB yoksa hiçbir şey yapmaz. Bir
veritabanı ancak ona açık her bağlantı kapandıktan sonra silinebilir; bu yüzden önce (bu sekmedeki) her `idbFs(name)`
nesnesinde `close()` çağırın, yoksa söz onlar kapanana kadar bekler. Projeyi hâlâ açık tutan diğer sekmeler de silmeyi
geciktirir. Hiç var olmamış bir ad hata değildir. Silme geri alınamaz ve bir çöp kutusuna taşıma yapmaz.

## Parametreler

- `name` — `idbFs`'e verdiğiniz adın aynısı.

`Promise<void>` döner.

## Örnek

```ts
import { idbFs, deleteIdbFs } from "march/fs";

const project = idbFs("scratch");
await project.ready;
await project.writeFile("/a.txt", "temp");

// remove the whole project: close first, then delete
project.close();
await deleteIdbFs("scratch");

// a fresh object under the same name starts empty
const again = idbFs("scratch");
await again.ready;
console.log(await again.readdir("/")); // []
```

## Sık yapılan hatalar

- Proje açıkken silmek: çağrı kapanana kadar takılı kalır.
- Arayüzünüzde onay adımını unutmak; veri sonsuza dek gider.
- Veritabanı adını (`"march-fs:scratch"`) vermek: yalnızca `"scratch"` verin.
