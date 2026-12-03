`CaptionEditor`, altyazı ve şarkı sözü için bir düzenleyicidir. Ortam, yakınlaştırılabilir bir zaman çizelgesinin üstünde oynar; çizelgenin altında her ipucu yazabileceğiniz bir satırdır. İpucu bloklarını taşımak için sürükleyin, yeniden zamanlamak için kenarlarını sürükleyin, karaoke zamanlaması için seçili ipucunun kelime tutamaçlarını sürükleyin.

## Ne zaman kullanılır

- Tarayıcıda altyazı, şarkı sözü ya da döküm yapmak veya düzeltmek; kelimeleri dokunarak eşlemek dahil.
- Bütün bir parçayı kaydırmak, ölçeklemek ya da kare hızını dönüştürmek.
- Yalnız altyazı göstermek için `CaptionOverlay` ya da `LyricsView` kullanın.

## Nasıl çalışır

Düzenleyici, `march/captions`'tan bir `CueTrack` tutar ve her eylem bu ailenin saf bir işlevidir: taşıma, yeniden zamanlama, bölme, birleştirme, ekleme, silme, kaydırma, bul ve değiştir ve dokun-eşle (`moveCue`, `retimeCue`, `splitCue`, `mergeCues`, `insertCue`, `deleteCues`, `retimeCues`, `replaceText`, `tapStamp`). Her biri yeni bir parça döndürür; geri alma ve yineleme bu yüzden tamdır. Bir ipucu komşularına, oynatma kafasına ve (`bpm` verirseniz) bir vuruş ızgarasına yapışır; serbest yerleştirmek için Alt'a basılı tutun. Her satır bir okuma hızı ölçeri (`cps`) ve `validateCues`'in bulduğu, her biri tek tıkla düzelen sorunları gösterir. Dosyalar bir `src`'den, sürüklemeden ya da açma penceresinden `march/captions`'ın her biçiminde gelebilir; parça bunlardan birine ya da panoya dışa aktarılır.

Odak içindeyken tuşlar: Boşluk oynatır ya da duraklatır (dokunma kipinde damgalar), Enter sonraki satıra geçer, Alt ile oklar 50 ms iter, S böler, M birleştirir, Insert ya da N ekler, Delete siler, Ctrl+Z ve Ctrl+Shift+Z geri alır ve yineler.

## Prop'lar

- `track`: Düzenlenen parça; `bind:track` her değişikliği geri yazar.
- `setTrack`: Parçayı geri yazar (`bind:track` bunu verir).
- `onChange`: Her değişiklikten sonra parçayla çağrılır.
- `src`: Açılacak altyazı ya da söz dosyası (her march/captions biçimi; karakter kümesi ve biçim bulunur).
- `media`: Altyazılanacak ses ya da video (adres).
- `player`: Bunun yerine okunacak ve sürülecek oynatıcı (march/av).
- `duration`: Medya yokken süre, saniye (varsayılan son ipucunun bitişi + 5 sn).
- `waveform`: İpuçlarının altında dalga biçimi: bir düğüm ya da `(genişlikPx) => düğüm`.
- `peaks`: `waveform` yoksa basit çubuk olarak çizilen tepeler (0–1); düzenleyici sesi kendisi çözümlemez.
- `zoom`: Zaman çizelgesinin saniye başına pikseli (varsayılan 100); `bind:zoom`.
- `setZoom`: Yakınlaştırmayı geri yazar (`bind:zoom` bunu verir).
- `snap`: Sürüklemeler komşulara, imlece ve vuruşlara yapışır (varsayılan true; Alt bir sürüklemeyi serbest bırakır).
- `bpm`: Dakikadaki vuruş: zaman çizelgesinde sürüklemelerin yapıştığı vuruş ızgarası.
- `tap`: Dokun-eşle kipi: false (varsayılan), "line" ya da "word"; `bind:tap`.
- `setTap`: Dokun-eşle kipini geri yazar (`bind:tap` bunu verir).
- `validate`: Satır içi denetim kuralları (validateCues seçenekleri) ya da gizlemek için false.
- `formats`: Dışa aktarmada sunulan biçimler (varsayılan march/captions'ın bildiği her biçim).
- `copyFormat`: Kopyala düğmesinin yazdığı biçim (varsayılan "srt").
- `filename`: Dışa aktarılan dosyanın uzantısız adı (varsayılan "captions").
- `onExport`: İndirme yerine dışa aktarılanla çağrılır.
- `transcribe`: Konuşmadan metne kancası (sizin hizmetiniz): Yazıya dök düğmesi yalnız verilince görünür.
- `lang`: Metnin dili (kelime kipinde bölme; varsayılan parçanınki, yoksa "tr").
- `parts`: Kapatılacak parçalar: `{ waveform: false, overview: false }`.
- `motion`: Damgada satır parlaması ve bırakma ışıltısı; false (ya da azaltılmış hareket) kapatır.
- `readonly`: Yalnız göster: düzenleme yok (oynatma ve dışa aktarma çalışır).
- `disabled`: Devre dışı.
- `labels`: Kendi metinleriniz.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { CaptionEditor } from "march/player";

let $track = { cues: [] as { start: number; end: number; text: string }[] };

export const Editor = () => (
  <CaptionEditor bind:track={$track} media="/media/melody.wav" bpm={96} filename="melody" />
);

// open an existing file and tap it in sync, line by line
export const Tap = () => <CaptionEditor src="/talk.srt" media="/media/talk.mp3" tap="line" />;
```

## Sık yapılan hatalar

- Hem `track` hem `src` verip ikisini de beklemek: düzenleyici tek bir parçayı düzenler; birleştirmeniz gerekiyorsa dosyayı kendiniz bir `track` içine yükleyin.
- `bind:track` kullanmayı unutmak: onsuz düzenlemeler düzenleyicinin içinde kalır ve görmezsiniz.
- Düzenleyicinin yazıya dökmesini beklemek: metni zamanlar ve düzenler; otomatik döküm size aittir (`transcribe` prop'u).
