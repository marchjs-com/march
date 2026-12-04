`TransferRow`, yüklenen ya da inen tek bir dosyayı gösterir: küçük görsel (ya da türünün ikonu), ad, ilerleme çubuğu,
"40 MB'ın 12 MB'ı · 3,2 MB/sn · 0:12 kaldı" gibi bir sayılar satırı, durum rozeti ve yalnızca durumun izin verdiği
düğmeler (duraklat ya da sürdür, iptal, yeniden dene, kaldır). Aktarım bitince küçük görselin üstünde bir onay işareti
belirir; hata olursa bir çarpı ve hata iletisi görünür. Alanları düz değer ya da erişimci olan görev benzeri bir nesne
okur; bu yüzden `march/managers/upload`'ın yükleme görevi olduğu gibi uyar, kendi izlediğin bir indirme de uyar.
`UploadQueue` ve `DownloadQueue` (march/library) bu satırların listesidir.

## Ne zaman kullanılır

- İnsanların izleyip yönetebilmesi gereken tek bir yükleme ya da indirme: **TransferRow**.
- Özetli ve "hepsini duraklat" düğmeli çok sayıda yükleme: **UploadQueue** (her dosya için bir TransferRow çizer).
- Kota çubuğuyla çevrimdışı kaydedilen medya: **DownloadQueue**.
- Arkasında dosya olmayan ilerleme (derleme, içe aktarma): **Progress** ya da **ProgressRing**.

## Nasıl çalışır

`task`'ın her alanı değer ya da erişimci olabilir: `name`, `kind` (image, video, audio; geri kalanı dosya), `thumb`,
`state` (queued, uploading, downloading, paused, done, error, canceled), 0..1 arası `progress` (yoksa `loaded /
total`), saniyede bayt olarak `speed`, saniye olarak `eta` ve `error`. Düğmeler verildiyse `onPause`, `onResume`,
`onCancel`, `onRetry`'ı, verilmediyse görevin kendi `pause()`, `resume()`, `cancel()`, `retry()` yöntemlerini çağırır;
bir düğme yalnızca durumu uyduğunda ve onu karşılayan bir şey olduğunda görünür. `variant="compact"` ince çubuklu tek
satırdır. Her parça değiştirilebilir ya da kapatılabilir (`thumb`, `badge`, `meta`, `directionIcon`, `actions`,
`icons`, `kindIcons`), her metin `labels` ile gelir, `doneMotion` / `motion` hareketi seçer ya da durdurur.

## Örnek

```tsx
import { TransferRow } from "march/ui";
import { upload } from "march/managers/upload";
import { memoryAdapter } from "march/media-lib/storage";

const to = memoryAdapter();

function Uploader(props: { file: File }) {
  // görevin alanları erişimcidir: yükleme ilerledikçe satır onları izler
  const task = upload(props.file, { to, key: `media/${props.file.name}` });
  return <TransferRow task={task} onRemove={() => task.cancel()} />;
}

// kendi izlediğin bir indirme: düz sinyaller de olur
let $p = 0, $state = "downloading";
<TransferRow direction="down" variant="compact"
  task={{ name: "ders.mp4", kind: "video", state: () => $state, progress: () => $p }}
  onCancel={() => ($state = "canceled")} />;
```

## Erişilebilirlik ve klavye

Satır, dosyanın adını taşıyan bir `role="group"`'tur. İlerleme çubuğunun adı "ders.mp4 yükleniyor" (ya da "…
indiriliyor") olur ve değerini taşır. Her düğme dosyasını adlandırır ("ders.mp4'ü duraklat"); duraklat ve sürdür tek
düğmedir, dönüştüğünde odak üstünde kalır. Hata iletisi uyarı olarak okunur. Küçük görseldeki onay süstür: durumu
rozet sözle söyler.

## Sık yapılan hatalar

- Değişen bir değer yerine sayı vermek: erişimci ver (`() => $p`), yoksa satır başladığı yerde kalır.
- `onRemove` olmadan kaldır düğmesi beklemek: kaldırmak listenin işidir, düğme yalnız onunla görünür.
- Rozeti ve sayılar satırını birlikte gizlemek: o zaman durumu yalnız renk ve çubuk söyler; birini bırak.
