`applyHead()` bir head etiketi listesini (`resolveHead` çıktısı) `document.head`'e yazar. March'ın head yönetiminin DOM
yarısıdır: `installSeo` ve `useHead`, birleşmiş head her değiştiğinde onu çağırır.

## Ne zaman kullanılır

Uygulamada çağırmazsın; `installSeo` / `useHead` kullan. Yalnızca etiketleri `resolveHead` ile kendin üretip bir
belgeye (kendi head yöneticin, bir test, bir iframe belgesi) uygulamak istediğinde çağır.

## Nasıl çalışır

Head'i baştan kurmaz. Her etiket için `<head>` içinde aynı anahtarlı (`tagKey`) mevcut bir öğe arar: statik HTML'den
gelen ya da derleme zamanında yazılmış (`data-m-head` işaretli) etiket. Bulursa niteliklerini yerinde günceller;
bulamazsa `createElement` ile öğe oluşturur ve `data-m-head` ile işaretler. `innerHTML` kullanılmaz.

- Değiştirdiklerini hatırlar. Bir etiket artık istenmediğinde, **kendisinin oluşturduğu** etiket silinir; statik
  HTML'deki etiket özgün niteliklerine döner. Başlık önceki `document.title` değerine geri alınır.
- JSON-LD script'leri düzenlenmez, değiştirilir: yeni metin düğümüyle yeni bir `<script type="application/ld+json">`.
  Artık kimsenin sahiplenmediği derleme zamanı JSON-LD blokları silinir.
- `lang`, `<html lang>` değerini ayarlar; özgün değer hatırlanır ve `lang` verilmeyince geri yüklenir.

## Parametreler

- `tags` — `resolveHead`'den gelen `Tag[]`.
- `options` — `{ lang?, scripts? }`. `lang`, `<html lang>` değeridir. `scripts: false` JSON-LD'ye dokunmaz: ne yazılır
  ne silinir (Trusted Types altında ya da derlemeden gelen blokları korumak için).
- `doc` — yazılacak `Document`. Varsayılan `document`. Belge yoksa (sunucu) hiçbir şey yapmaz.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { resolveHead, applyHead } from "march/seo";

const tags = resolveHead([{ title: "Settings", description: "Account settings.", robots: "noindex" }]);
applyHead(tags, { lang: "en" });          // document.title and the meta tags are updated
applyHead(resolveHead([{ title: "Home" }])); // description and robots are removed/restored, title changes
```

## Sık yapılan hatalar

- İki yerden çağırmak: kayıt tutması sayfa genelindedir, iki yazar birbirinin etiketlerini geri alır.
- Kendisinin oluşturmadığı ya da devralmadığı etiketleri silmesini beklemek: ilgisiz head etiketlerine dokunmaz.
