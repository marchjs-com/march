`findRepo`, "bu yol hangi depoya ait?" sorusunu yanıtlar. Bir yoldan başlayıp o klasöre, sonra her üst klasöre `.git` için
bakar ve onu tutan klasörü döndürür; yoksa `undefined` verir. `/projects/site/src/app.ts` açan bir düzenleyicinin dalını
ve değişikliklerini göstermek için proje kökünü bulma şeklidir.

## Ne zaman kullanılır

- Açık bir dosyayı ya da seçilen klasörü deponun köküne eşlemek: **findRepo**, ardından `openRepo(fs, { dir: root })`.
- Git özelliklerini mi yoksa "Depoyu başlat" önerisini mi göstereceğine karar vermek: `undefined` depo yok demektir.
- `.git` olan klasörü zaten biliyorsan: doğrudan `openRepo` çağır.

## Nasıl çalışır

`path`'ten (varsayılan `"/"`) başlar, `<dir>/.git/HEAD`'in var olup olmadığına bakar; yoksa üst klasöre (`dirname`) geçer ve
tekrarlar, `"/"`'te biter. Buna sahip ilk klasör mutlak yol olarak döndürülür. `.git/HEAD` gerektirdiği için boş bir `.git`
klasörü ya da bir `.git` *dosyası* (worktree, alt modül) sayılmaz. Yalnızca okur, `Repo` oluşturmaz ve sembolik bağları
özel olarak izlemez. Yol, verilen `fs` içinde mutlak olmalıdır; dosya yolu da çalışır, çünkü ilk denetim başarısız olur
ve arama yukarı çıkar.

## Parametreler

- `fs: FileSystem`: aranacak dosya sistemi.
- `path = "/"`: nereden başlanacağı.

## Dönüş değeri

`Promise<string | undefined>`: deponun klasörü (örneğin `"/projects/site"`) ya da `undefined`.

## Örnek

```ts
import { findRepo, openRepo, initRepo } from "march/git";

async function repoFor(filePath: string) {
  const root = await findRepo(fs, filePath);
  if (!root) return undefined;                // not under version control
  return openRepo(fs, { dir: root });
}

// In a project with /work/site/.git
console.log(await findRepo(fs, "/work/site/src/app.ts"));   // "/work/site"
console.log(await findRepo(fs, "/tmp/notes.txt"));          // undefined
```

## Sık yapılan hatalar

- Yanlış dosya sisteminin yolunu vermek (bir URL ya da başka bir şeye göreli yol): verdiğin `fs`'in yollarını kullan.
- Sonucu dosyanın klasörü sanmak: depo köküdür ve birkaç seviye yukarıda olabilir.
- Büyük bir ağaçtaki her dosya için çağırmak: kökü proje başına bir kez bul.
