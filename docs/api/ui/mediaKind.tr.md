`mediaKind(src)` bir medya adresinin neyi gösterdiğini yalnızca dosya uzantısına bakarak tahmin eder: `"video"`,
`"audio"` ya da `"image"`. Hiçbir şey indirmez, sunucunun içerik türüne bakmaz; bu yüzden anında çalışır ve çizim
sırasında çağırmak güvenlidir. `Media` bunu `kind="auto"` için, `openMedia` varsayılan olarak, `Overlay` ise görsel
mi video katmanı mı kuracağına karar vermek için kullanır. Bir ek için ikon seçmek, oynatıcı belirlemek ya da bir
dosya listesini süzmek için kendin de kullan.

## Parametreler

- `src` — adres ya da dosya adı (herhangi bir değer; metne çevrilir, `null` / `undefined` `""` olur). Uzantıdan sonra
  gelen sorgu ya da `#` kısmı sorun değildir: `clip.mp4?v=2` ve `song.mp3#t=30` tanınır.

## Dönüş değeri

- `.mp4`, `.m4v`, `.mov`, `.webm`, `.ogv` için `"video"`.
- `.mp3`, `.m4a`, `.aac`, `.wav`, `.ogg`, `.oga`, `.opus`, `.flac` için `"audio"`.
- Uzantısı hiç olmayanlar dahil diğer her şey için `"image"`.

Eşleşme büyük / küçük harfe bakmaz (`PHOTO.MP4` bir videodur).

## Örnek

```tsx
import { mediaKind } from "march/ui";
import { Icon, image, video, music } from "march/icons";
import { For } from "march";

const icons = { image, video, audio: music };

// one row per attachment with an icon for its kind
const Files = (props: { files: { name: string; url: string }[] }) =>
  <ul>
    <For each={props.files} key="url">{(f) =>
      <li><Icon of={icons[mediaKind(f().url)]} /> {f().name}</li>}
    </For>
  </ul>;
```

## Sık yapılan hatalar

- `"image"`'ı "bu bir görseldir" diye okumak: aynı zamanda "bilinmiyor" demektir. Bir PDF ya da uzantısız bir adres
  (`/files/42`) da `"image"` döndürür. Gerçek MIME türün varsa (yüklemedeki `file.type`) onu tercih et.
- `.ogg`'un video olmasını beklemek: Ogg dosyaları ses sayılır; Ogg video için `.ogv` kullan.
