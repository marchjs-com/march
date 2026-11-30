`openMedia(src, options?)` bir medya dosyasını kalıcı (modal) bir pencerede açar: bir küçük resme, bir eke ya da
"Önizle" bağlantısına tıklanır; görsel, video ya da ses başlığı, kapatma düğmesi ve alışılmış pencere davranışıyla
(odak tuzağı, Escape, sonra odağın geri dönmesi) büyük olarak görünür. Pencerenin içinde bir `Media` çizer; bu yüzden
tür varsayılan olarak uzantıdan tahmin edilir ve yüklenemeyen dosya boş bir kutu yerine bir ileti gösterir. Bir
bileşen değil, bir işlevdir: bir olay işleyicisinden çağır.

## Parametreler

- `src` — dosyanın adresi.
- `options` — hepsi isteğe bağlı:
  - `title` — pencerenin başlığı. Varsayılan "Preview" (çevrilir). Dosya adını ya da açıklamayı kullan.
  - `kind` — `"auto"` (varsayılan: uzantıdan), `"image"`, `"video"` ya da `"audio"`.
  - `alt` — görselin alternatif metni.
  - `poster` — video oynamadan önce gösterilen görsel.
  - `size` — pencere boyutu: `"sm"`, `"md"`, `"lg"` (varsayılan) ya da `"full"`.
  - `autoplay` — video ya da sesi hemen başlat. Varsayılan `false`.
  - `fallback` — dosya yüklenemezse gösterilen metin ya da düğüm. Varsayılan "Could not load media".

## Dönüş değeri

Pencere kapanınca sonuçlanan bir `Promise`. Görüntüleyicide değer döndüren düğme olmadığı için `undefined` ile
çözülür; önizleme kapandıktan sonra bir şey yapmak istediğinde (liste öğesine odağı geri vermek, dosyayı görüldü
saymak) bekle.

## Nasıl çalışır

İçerik olarak bir `Media` (`controls` açık) ile `openDialog` çağırır. Video ve ses tarayıcının oynatıcı denetimlerini
gösterir; döngüye alınmaz, sessize alınmaz. Pencere kapanınca medya öğesi kaldırılır, oynatma da durur.

## Örnek

```tsx
import { openMedia, Picture, Button } from "march/ui";

function Thumb(props: { file: { url: string; thumb: string; name: string } }) {
  const open = async () => {
    // wait for the viewer to close, then mark the file as seen
    await openMedia(props.file.url, { title: props.file.name, alt: props.file.name, autoplay: true });
    console.log("seen", props.file.name);
  };
  return <Button variant="ghost" class="thumb" on:click={open} aria-label={`Open ${props.file.name}`}>
    <Picture src={props.file.thumb} alt="" width={160} height={120} fit="cover" />
  </Button>;
}
```

## Sık yapılan hatalar

- Bir işleyici yerine çizim sırasında çağırmak: kod her çalıştığında bir pencere açar.
- Uzantısız adreslerde `kind="auto"`'ya güvenmek: `kind` ver.
- Tıklama olmadan sesli otomatik oynatma: tarayıcılar sesli kendiliğinden oynatmayı engeller; `autoplay` en iyi
  pencereyi açan tıklamanın hemen ardından çalışır.
