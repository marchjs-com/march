`Seekbar`, bir oynatıcının zaman çizelgesidir. Oynatılan dolgu saatle kayar; tamponlanmış aralıklar, bölüm dilimleri, vurgulu aralıklar (giriş, özet, jenerik), yer imleri ve zaman damgalı yorumlar ve A-B döngüsü izin üstündedir; üzerine gelince yukarıda bir "en çok oynatılan" ısı çizgisi yükselir; bir dalga biçimi üstüne konabilir. Üzerine gelince zamanı, bölüm adını ve video küçük resmini gösteren bir balon çıkar. Sürükleme tarar: başparmak büyür, balon izler ve oynatıcı bırakınca (ya da canlı) arar.

## Ne zaman kullanılır

- Bölümleri ya da işaretleri olan her ses ya da video oynatıcının ilerleme çubuğu.
- Oynatıcısız saniye cinsinden taranabilir bir değer (`bind:value`).
- İnce, kadran gibi tarama için `JogWheel` kullanın; izdeki yorumlar için `TimedComments` buna dayanır.

## Nasıl çalışır

`player` ile zamanı, süreyi ve tamponlamayı okur ve arar; yoksa `value`, `duration` ve `onSeek` kullanın. `chapters`, `ranges`, `marks` ve `heat` veri dizileridir; `thumbnail`, zamandan bir sprite karesine (`{ url, x, y, w, h }`) bir işlevdir; `waveform` ya da `peaks` izin arkasına bir dalga biçimi çizer; `heatPath()` yumuşak ısı çizgisini yapar. Tuşlar `keyStep` (oklar), `fineStep` (Shift ile) ve `pageStep` kadar ilerletir; bölüm kenarları ve işaretler yakınında sürüklerken yapışır. Canlı yayın (`live`) bir CANLI ucu gösterir. Değerin erişilebilir metni söylenen bir zamandır; `valueText` ve `format` bunu değiştirebilir. Zamanlar `clockText()` ile yazılır.

## Prop'lar

- `player`: Okunacak ve sürülecek oynatıcı (march/av). Yoksa `value` / `duration` / `onSeek` kullanılır.
- `value`: Güncel zaman, saniye (oynatıcı yokken); `bind:value` atlanan zamanı geri yazar.
- `duration`: Süre, saniye (oynatıcı yokken).
- `onSeek`: Gidilecek zamanla çağrılır (sürükleme, tıklama, tuş, işaret sonrası).
- `onSeekStart`: Bir sürükleme ya da tuş basışı başlar.
- `onSeekEnd`: Sürükleme biter (atlamadan sonra).
- `onScrub`: Sürüklerken parmağın altındaki zaman (bitince null).
- `live`: Sürüklerken atla (varsayılan: yalnız bırakınca; başparmak ve balon zamanı önizler).
- `buffered`: Saniye cinsinden tamponlanmış aralıklar (varsayılan: oynatıcınınki).
- `chapters`: Bölümler: aralıklı parçalar, başlık balonda (varsayılan: oynatıcınınki).
- `ranges`: Vurgulanan aralıklar (`kind` intro, recap, credits ya da sizinki); etiket balonda görünür.
- `marks`: Yer imleri / zamanlı yorumlar: çubukta nokta (ya da üstünde avatar); basınca oraya atlar.
- `onMark`: Bir işarete basılınca çağrılır.
- `snap`: Bir işarete ya da bölüm başına yakın sürükleme ona yapışır (varsayılan true).
- `loop`: A-B döngü bölgesi (varsayılan: oynatıcının `loop()`'u); null gizler.
- `thumbnail`: Bir zamanın küçük resmi (adres ya da sprite karesi); varsayılan: öğenin `thumbnails`'ı, sonra bölüm görseli.
- `thumbnailWidth`: Balondaki küçük resmin genişliği, px (varsayılan 160).
- `heat`: "En çok oynatılan" ısı (eşit dilim başına 0–1), çubuğun üstünde yumuşak çizgi; varsayılan öğenin `heat`'i; false gizler.
- `heatShow`: Isı çizgisi ne zaman görünür: "hover" (varsayılan) ya da "always".
- `waveform`: Çubuğun üstünde dalga biçimi: bir düğüm ya da `(width) => düğüm`.
- `peaks`: `waveform` yoksa basit çubuklar olarak çizilen tepeler (0–1); varsayılan öğenin `peaks`'i.
- `bubble`: Üzerine gelme balonu: true (varsayılan), false ya da kendi içeriğiniz için `(info) => düğüm`.
- `thumb`: Başparmak: true (varsayılan), false ya da kendi düğümünüz.
- `keyStep`: Bir ok tuşunun kaydırdığı saniye (varsayılan 5); Shift: `fineStep`.
- `fineStep`: Shift ile ok tuşunun kaydırdığı saniye (varsayılan 1).
- `pageStep`: PageUp / PageDown'ın kaydırdığı süre payı (varsayılan 0.1).
- `size`: sm, md (varsayılan) ya da lg: çubuğun kalınlığı.
- `color`: Çalınan dolgu ve başparmak için tema renk belirteci (varsayılan: vurgu rengi).
- `motion`: Başparmak işaretçinin altında büyür, balon belirir: false (ya da azaltılmış hareket) sabit tutar.
- `format`: Bir zamanın saat metni (balon ve sesli değer); varsayılan "1:23" / "1:02:03".
- `valueText`: Sesli okunan değer (`aria-valuetext`); varsayılan "1:23 / 4:05" ve bölüm.
- `labels`: Kendi metinleriniz: `seek` (ad), `of` ("{0} / {1}"), `live` ("Canlı").
- `disabled`: Hareket ettirilemez.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { Seekbar } from "march/player";

export const Bar = (p: { player: any }) => <Seekbar player={p.player} />;

// without a player
let $t = 0;
export const Standalone = () => (
  <Seekbar
    bind:value={$t} duration={245}
    chapters={[{ time: 0, title: "Intro" }, { time: 60, title: "Verse" }]}
    marks={[{ time: 42, label: "Best part" }]}
  />
);
```

## Sık yapılan hatalar

- `chapters` değerlerini milisaniye olarak vermek: zamanlar saniyedir.
- Kullanıcı sürüklerken kendi işleyicinizde her karede `value` güncellemek: tarama durumunu bileşen tutsun, siz `onSeek` okuyun.
- `peaks` ya da `waveform` yuvası olmadan dalga biçimi çizmeye çalışmak: iz yalın bir çizgi kalır.
