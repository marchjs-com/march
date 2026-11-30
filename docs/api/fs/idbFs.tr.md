`idbFs(name)`, bu tarayıcının IndexedDB deposunda tutulan bir dosya sistemi oluşturur; böylece proje yenilemelerden ve
yeniden başlatmalardan sağ çıkar. Tarayıcıdaki bir IDE'de projenin varsayılan yeridir: izin penceresi yok, çevrimdışı
çalışır ve sitenizin tüm sekmeleri tarafından paylaşılır.

## Ne zaman kullanılır

- Uygulama içinde proje ya da belge saklamak için: `idbFs("my-project")`.
- Birden çok projede: her biri için ayrı `name` (`idbFs("blog")`, `idbFs("shop")`); birini silmek için `deleteIdbFs`.
- Dosyaları kullanıcının diskinde de görmesi gerekiyorsa `localFs(await pickFolder())`. Büyük dosya ve hız için
  alternatif `opfsFs`, geçici veri için `memoryFs`'tir.

## Nasıl çalışır

Veri, düğümleri tutan tek bir nesne deposuna sahip `march-fs:<name>` adlı veritabanında yaşar. Açılışta **bütün ağaç
belleğe okunur**; böylece okuma ve listeleme anlıktır, her yazma önce belleği sonra veritabanını sırayla değiştirir.
Açılış asenkrondur: dönen nesne hemen kullanılabilir çünkü her yöntem `ready` değerini bekler (`await` de
edebileceğiniz bir söz); ama içeriğin yüklenmiş olmasına güvenmeden önce (örneğin ilk `walk` çağrısından önce)
`await fs.ready` yazın.

- Aynı `name` kullanan diğer sekmeler yazmaları `BroadcastChannel` ile duyar ve dokunulan düğümleri yeniden okur; o
  sekmelerdeki `watch` geri çağrıları değişiklikleri `external: true` işaretli alır. Yazan sekme kendi değişikliklerini
  işaretsiz alır.
- `kind` değeri `"idb"`, `caps` değeri `{ persistent, writable: true, watch: "native" }` olur. IndexedDB yoksa (onu
  engelleyen gizli kip, eski tarayıcı) bellekte çalışır ve `caps.persistent` `false` olur. Veritabanı hataları
  `console.error` ile günlüğe yazılır, dosya işlemlerinden fırlatılmaz.
- `close()` kanalı ve veritabanı bağlantısını kapatır; projeyle işiniz bitince çağırın.

## Parametreler

- `name` — veritabanı adının sonu. Farklı adlar ayrı dosya sistemleridir.

Ek olarak `ready: Promise<void>` ve `close(): void` taşıyan bir `FileSystem` döner.

## Örnek

```ts
import { idbFs, readTextOr, writeText } from "march/fs";

const project = idbFs("notes");
await project.ready; // the saved tree is now in memory

// first visit: seed it; later visits: keep what the user wrote
if ((await readTextOr(project, "/hello.md")) === "") await writeText(project, "/hello.md", "# Hello");

// react to edits from other tabs
const stop = project.watch!("/", (changes) => {
  for (const c of changes) if (c.external) console.log("changed in another tab:", c.path);
});
// ... later
stop();
project.close();
```

## Sık yapılan hatalar

- Aynı `name` adını bir sayfada iki kez açıp belleği paylaşacaklarını sanmak: her çağrı kendi kopyasını yükler.
- `deleteIdbFs(name)` sonrasında `idbFs` nesnesini kullanmak: veritabanını bıraktı ve yalnız bellekte çalışır; yenisini açın.
- Çok büyük dosyaları burada tutmak: her şey bellekte durur.
