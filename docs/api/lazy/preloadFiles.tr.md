`preloadFiles(files, low)`, tarayıcı verilen dosyaları erkenden indirsin diye belgenin head'ine `<link>` etiketleri ekler.
`preloadChunks`'ın altındaki ilkel işlemdir: manifesto anahtarı değil de dosya yolların varsa (`chunksOf`'tan ya da kendi
listenden) bunu kullan. JavaScript `rel="modulepreload"` (indirilir, ayrıştırılır, modül olarak önbelleğe alınır), CSS
`rel="preload" as="style"`, tahmine dayalı indirmeler `rel="prefetch"` alır.

## Ne zaman kullanılır

- Isıtmak istediğin derlenmiş dosyaların listesi: **preloadFiles**.
- Manifesto anahtarın var: dosyaları önce kendisi bulan **preloadChunks**.

## Nasıl çalışır

Her dosya bir kez eklenir: önceden istenmiş yol atlanır (prefetch ayrı izlenir; yani daha önce prefetch edilen dosya
sonradan normal olarak istenebilir). Göreli yollar, sayfa hangi rotayı gösterirse göstersin, `appBaseUrl()`'den gelen
uygulama taban adresine göre çözülür. Adı `.css` ile bitiyorsa (isteğe bağlı `?v=` sorgusuyla) CSS sayılır. Her etiket
`data-march-preload` özniteliğini taşır; böylece bulabilirsin. `document` yoksa (sunucu çizimi, worker) bir şey yapmaz.

## Parametreler

- `files` — derlenmiş dosyaların uygulama köküne göre yolları.
- `low` — `true` her şey için `prefetch` kullanır (en düşük öncelik, tahminler için); varsayılan `false`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { chunksOf, preloadFiles } from "march/lazy";

// after the dashboard has painted, prefetch the files of the report page quietly
const files = chunksOf("src/pages/report.tsx");
if (files) preloadFiles(files, true);
```

## Sık yapılan hatalar

- Kaynak yollarını (`src/pages/report.tsx`) vermek: derlenmiş dosya adları gerekir; çevirmek için `chunksOf` kullan.
- Sayfanın hiç kullanmayacağı dosyaları önceden yüklemek: tarayıcı konsolda uyarır ve indirme boşa gider.
