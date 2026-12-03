`AudioPlayer`, on iki görünümlü tek bir ses oynatıcıdır; `march/av`'daki bir `MediaPlayer` ve kuyruk üzerine medya denetimlerinden (`PlayButton`, `Seekbar`, `TimeDisplay`, `VolumeControl`, `SpeedControl`, `JogWheel`) kurulur. Ona bir `src`, bir `item`, bir `items` listesi (ya da `queue`) ya da kendi `player`'ınızı verin, bir `variant` seçin; çalışan bir oynatıcıdır.

## Ne zaman kullanılır

- Bir sayfada müzik, podcast, sesli mesaj ya da sesli kitap çalmak: **AudioPlayer**, yere uyan görünümle.
- Kullanıcı sayfalar arasında gezinirken çalmaya devam etmesi gereken oynatıcı: `variant="mini"` ile `sticky`.
- Video için `VideoPlayer` kullanın. Kendi yerleşiminiz için yalın bir düğme ya da çubuk için doğrudan `PlayButton` ve `Seekbar`.

## Nasıl çalışır

`variant` görünümü seçer: `full`, `compact` (podcast satırı), `mini` (ince bir çubuk), `voice` (diğer müziği kısan sohbet sesli mesajı), `vinyl` (çizebileceğiniz bir plak), `cassette` (iki makara), `now-playing` (bulanık kapak ve söz), `island` (yayla açılan bir hap), `stack` (sonraki parça için kartı kaydırın), `widget` (`size` s, m ya da l), `story` (bölümler, yanlara dokunma) ve `audiobook` (bölümler, notlu yer imleri, geri sarmalı uyku sayacı, kitap başına hız). Tüm görünümler aynı motoru paylaşır; aşağıdaki seçenekler her birinde aynı çalışır ve `theme="cover"` renklerini kapak resminden alır.

`sticky` ile bir `mini` oynatıcı, yollarınızın dışında sayfanın altına yerleşir; yol değişimi onu durdurmaz. `hasStickyPlayer()` ve `closeStickyPlayer()` başka koddan okur ve kapatır.

## Prop'lar

- `src`: Çalınacak tek dosya (adres).
- `item`: Üst verisiyle tek öğe.
- `items`: Birden çok öğe: onlar için bir sıra kurulur.
- `queue`: Bir sıra (march/av `queue()`) ya da öğeler.
- `start`: Başlanacak öğenin sırası (varsayılan 0).
- `player`: Gösterilecek ve sürülecek mevcut oynatıcı (bileşenle birlikte kapatılmaz).
- `onReady`: Bir kez api ile çağrılır (oynatıcı, sıra, üst veri).
- `readTags`: Öğede yoksa başlık / sanatçı / kapak / bölümleri dosyanın etiketlerinden oku.
- `virtual`: <audio> öğesi yok: zaman kendi akar (önizleme, test).
- `variant`: Görünüm (varsayılan "full").
- `size`: "widget" görünümünün boyutu: s, m (varsayılan) ya da l.
- `sticky`: Mini görünüm: ekranın altına, sayfanın dışına yerleşir ve sayfa değişince çalmaya devam eder; metin anahtarıdır.
- `theme`: "cover": renkler kapaktan (parçalar arasında geçişli); "accent" (varsayılan): uygulamanın vurgu rengi.
- `color`: Denetimlerin tema rengi (varsayılan vurgu).
- `controls`: Hangi denetimler görünür: true (varsayılan), false ya da liste.
- `skipBack`: Geri düğmesinin saniyesi (varsayılan 10; 0 gizler).
- `skipForward`: İleri düğmesinin saniyesi (varsayılan 30; 0 gizler).
- `keys`: Odak içerideyken ortam tuşları ya da seçenekleri.
- `session`: Medya Oturumu: kilit ekranı, kulaklık düğmeleri.
- `resume`: Her öğeyi kaldığı yerden başlat ya da seçenekleri.
- `gapless`: Sıradaki öğeler arasında boşluk yok.
- `crossfade`: Sıradaki öğeler arasında geçiş: saniye ya da seçenekler.
- `sleepOptions`: Uyku zamanlayıcısı menüsündeki dakikalar.
- `exclusive`: Aynı anda tek ses (varsayılan true).
- `mix`: Diğer oynatıcılarla birlikte çal.
- `duck`: Bu çalarken diğerlerini kıs ("voice" için varsayılan true).
- `background`: Gizli sekme: "play", "pause" ya da "mute".
- `download`: İndirme / çevrimdışı düğmesi: düğüm ya da `(öğe) => düğüm`.
- `top`: Her şeyin üstünde.
- `actions`: Araçların yanında kendi düğmeleriniz.
- `controlsStart`: Oynatma düğmelerinden önce.
- `controlsEnd`: Oynatma düğmelerinden sonra.
- `cover`: Kapak: görsel adresi, kendi düğümünüz, `(api) => düğüm` ya da false.
- `meta`: Başlık ve sanatçı: kendi düğümünüz ya da false.
- `footer`: Her şeyin altında.
- `waveform`: "voice": tepe çubukları yerine kendi dalga biçiminiz.
- `peaks`: "voice": 0–1 tepeler (varsayılan öğeninki).
- `unheard`: "voice": henüz dinlenmedi (nokta); `bind:unheard` ilk çalışta temizler.
- `setUnheard`: unheard'ü geri yazar.
- `rates`: "voice": hız çipinin gezdiği hızlar.
- `level`: "now-playing": kapağın birlikte nefes aldığı 0–1 düzey.
- `lyrics`: "now-playing": sözler (düğüm, CueTrack ya da adres).
- `bookmarks`: "audiobook": yer imleri; `bind:bookmarks` geri yazar.
- `setBookmarks`: Yer imlerini geri yazar.
- `rewind`: "audiobook": uyku zamanlayıcısının duraklatmasından sonra yeniden çalınca geri sarılan saniye.
- `book`: "audiobook": hatırlanan hız ve yer imleri için kitap kimliği.
- `onQueue`: Sırayı başka bir yerde aç.
- `onTrackChange`: Öğe değişti.
- `onTimeUpdate`: Çalarken saniye cinsinden zaman.
- `onExpand`: "mini" / "island": açıldı ya da kapandı.
- `onClose`: Yapışkan mini oynatıcı kapatıldı.
- `motion`: Hareket: true (varsayılan) ya da false / "none".
- `animations`: Her adlı animasyon: false kapatır, işlev değiştirir.
- `labels`: Kendi metinleriniz.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { AudioPlayer } from "march/player";

export const Episode = () => <AudioPlayer src="/media/episode-4.mp3" variant="compact" />;

export const Album = (p: { tracks: { src: string; title: string; artist: string; cover?: string }[] }) => (
  <AudioPlayer items={p.tracks} variant="vinyl" theme="cover" />
);

// a docked bar that keeps playing across route changes
export const Dock = () => <AudioPlayer src="/media/radio.mp3" variant="mini" sticky="radio" />;
```

## Sık yapılan hatalar

- `sticky`'yi başka görünümle kullanmak: yalnız `variant="mini"` yerleşir.
- Hem `src` hem `items` vermek: bir kaynak seçin; listeler için `items` ya da `queue`.
- Başka yerdeki bir düğme için ikinci bir oynatıcı kurmak: aynı `player` değerini verin, uyumlu kalsınlar.
