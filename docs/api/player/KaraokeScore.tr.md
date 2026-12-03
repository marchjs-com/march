`KaraokeScore`, insanların eşlik edip puan almasını sağlar. Bir perde şeridi, melodinin notalarını bir oynatma kafasının önünden kaydırırken şarkıcının sesi bir tuvalde canlı olarak üstüne çizilir: tutturulan notalar parlar, kaçırılanlar solar ve şarkıcı perdedeyken oynatma kafasındaki nokta yeşile döner.

## Ne zaman kullanılır

- Melodi, söz dosyası ve mikrofonlu bir karaoke ya da şarkı çalışma ekranı.
- Mikrofonsuz, sanal bir şarkıcıyla demo.
- Yalnız söz göstermek için `LyricsView` kullanın.

## Nasıl çalışır

Ses herhangi bir perde kaynağından gelir: `march/audio`'dan `audioSource("mic")` ("Mikrofonu başlat" düğmesi bunu `requestSource` ile ister), demolar için `march/av/pitch`'ten `demoSinger()` ya da kendi kaynağınız. Perde algılama, `march/av/pitch`'ten YIN'dir. Melodi bir nota listesi ya da `"bpm 120\n@0 C4:1 E4:1 G4:2"` gibi bir metindir. Tuval hareket motoruyla çizilir; karede en çok bir kez ve ekran dışındayken hiç. Görünüm, kayan bir puan (`CountRoll`), art arda 3, 8 ve 15'te kızışan bir seri alevi, her söz satırından sonra bir derece, sözleri (`LyricsView`, `strip` ya da `single`) ve sonda bir özet kartı ekler. `difficulty`, perdenin ne kadar yakın olması gerektiğini belirler.

## Prop'lar

- `player`: Eşlik parçası (march/av): zamanı şeridi sürer.
- `time`: Oynatıcı yokken şarkı zamanı (saniye).
- `notes` (zorunlu): Melodi: NoteTrack ya da parseNoteTrack metni / JSON'u.
- `source`: Ses: `audioSource("mic")`, `demoSinger(…)` ya da herhangi bir PitchSource. Etkinse hemen puanlanır; değilse başlat düğmesi başlatır.
- `requestSource`: `source` yokken başlat düğmesi bununla bir kaynak ister; başlatılır, sökülünce durdurulur.
- `detect`: Kendi perde algılayıcınız. Varsayılan YIN.
- `pitchOptions`: Yerleşik algılayıcının seçenekleri.
- `lyrics`: Şeridin altındaki sözler: CueTrack ya da ham metin; false: yok. Satırlar tek tek derecelenir.
- `lyricsSrc`: Sözlerin adresi.
- `lyricsLook`: "strip" (varsayılan: bu satır ve sonraki) ya da "single".
- `lyricsProps`: Ek LyricsView özellikleri.
- `difficulty`: Ne kadar yakın doğru sayılır: easy (80 sent), normal (50), hard (25) ya da sent.
- `octaveFree`: Her oktav sayılır (varsayılan true).
- `hitRatio`: İsabet için notanın perdede söylenmesi gereken payı. Varsayılan 0,5.
- `latency`: Mikrofon gecikmesi (saniye). Varsayılan 0.
- `window`: Şeritte görünen şarkı süresi (saniye). Varsayılan 6.
- `range`: Şeridin MIDI aralığı.
- `trace`: Sesinizin perde izini çiz (varsayılan true).
- `noteNames`: Do çizgilerinde ve güncel notada nota adları (varsayılan true).
- `counter`: Puan sayacı: true, false ya da kendi düğümünüz.
- `streak`: Seri alevi: true, false ya da kendi düğümünüz.
- `rating`: Satır derecesi rozeti: true, false ya da kendi düğümünüz.
- `summary`: Sondaki özet kartı: true, false ya da kendi düğümünüz.
- `startButton`: Mikrofon düğmesi: true, false ya da kendi düğümünüz.
- `ratings`: Derece basamakları, en yüksek önce.
- `announce`: Her satırın derecesini ve son puanı nazikçe duyur (varsayılan true).
- `motion`: false: hareket yok (sabit şerit); azaltılmış hareket de böyle.
- `labels`: Kendi metinleriniz.
- `onScore`: Her değerlendirilen notadan sonra (kare başına değil).
- `onNote`: Bir nota değerlendirildi.
- `onLine`: Bir satır derecelendirildi.
- `onFinish`: Bütün notalar değerlendirildi (ya da oynatıcı bitti).
- `onRestart`: "Yeniden söyle"ye basıldı.
- `onListen`: Dinleme başladı / durdu.
- `onReady`: Denetim tutamacı.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { KaraokeScore } from "march/player";
import { audioSource } from "march/audio";

export const Sing = (p: { player: any }) => (
  <KaraokeScore
    player={p.player}
    notes={"bpm 120\n@0 C4:1 E4:1 G4:2"}
    lyricsSrc="/media/song.lrc"
    requestSource={() => audioSource("mic")}
    difficulty="normal"
  />
);
```

## Sık yapılan hatalar

- Mikrofonu kendiliğinden istemesini beklemek: bir `requestSource` (ya da `source`) verin; kullanıcı "Mikrofonu başlat"a basar.
- Yanlış oktavda melodi: notalar bilimsel perde yazımındadır (`C4` orta Do'dur).
- HTTP üzerinden kullanmak: tarayıcılar mikrofona yalnız güvenli sayfalarda izin verir.
