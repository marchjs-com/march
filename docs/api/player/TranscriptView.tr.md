`TranscriptView`, bir kaydın bütün dökümünü konuşana göre paragraflara ayrılmış olarak gösterir (bir avatar, renkli bir ad ve atlayan bir zaman damgası). Herhangi bir kelimeye tıklayarak oraya atlayın; söylenen kelime kelimeden kelimeye kayan bir hapla işaretlenir; görünüm okuyucu uzaklaşana dek zamanı izler ("şimdiye dön" çipi geri getirir). Bir arama kutusu eşleşmeleri sayar ve gezer; kopyalama ve dışa aktarma SRT, WebVTT, metin ya da JSON yazar.

## Ne zaman kullanılır

- Dökümü olan (Whisper ya da herhangi bir altyazı dosyası) bir podcast, ders ya da toplantı kaydı.
- Kelimelerde anlam ve söyleniş olan dil öğrenme.
- Kısa eşzamanlı söz için `LyricsView`; videoda altyazı için `CaptionOverlay` kullanın.

## Nasıl çalışır

Bir `player` (`march/av`'dan) ya da `onSeek` ile `time` ve bir `track`, bir `src` (Whisper JSON dahil `march/captions`'ın her biçimi) ya da `cues` okur. Paragraflar `buildParagraphs()` ile gelir (konuşan değişince, `gap`'ten uzun bir duraklamadan ya da `max` saniyeden sonra yenisi). `speakers`, kimlikleri `{ name, avatar, color }` değerlerine eşler; adlar `SpeakerLabel` renkleriyle gösterilir. Uzun dökümler yalnız görünen paragrafları çizer. Arama Türkçe harflere duyarlıdır ("istanbul", "İstanbul"u bulur). Kopyalama `transcriptText()` yazar; dışa aktarma `march/captions` kullanır. `dictionary` ve `speak` kelimelere anlam ve söyleniş ekler.

## Prop'lar

- `track`: Döküm (kelime ve konuşanlı Whisper JSON ideal; her march/captions parçası olur).
- `src`: Yüklenecek döküm dosyası.
- `lang`: Metnin dili (varsayılan parçanınki).
- `player`: İzlenecek ve sarılacak oynatıcı (march/av).
- `time`: Zaman, saniye (oynatıcı yokken).
- `onSeek`: Gidilecek zamanla çağrılır.
- `speakers`: Konuşan kimliğine göre ad, avatar, renk; false konuşanları gizler.
- `avatars`: Adların yanında avatar (varsayılan true).
- `timestamps`: Saran zaman damgaları (varsayılan true).
- `follow`: Oynarken zamanı izle (varsayılan true).
- `highlight`: Konuşulan kelimeyi ("word"), yalnız paragrafı ya da hiçbirini (false) işaretle.
- `search`: Arama kutusu (varsayılan true).
- `query`: Arama metni (`bind:query`).
- `tools`: Kopyala ve dışa aktar: false ya da hangileri.
- `filename`: Dışa aktarılan dosyanın adı (uzantısız).
- `onExport`: İndirme yerine dışa aktarılanla çağrılır.
- `virtualize`: Yalnız görünen paragrafları çiz: true, false ya da kaç paragraftan sonra (varsayılan 300).
- `gap`: Bu kadar saniyeden uzun duraklama yeni paragraf açar (varsayılan 2).
- `onWord`: Tıklanan kelimeyle çağrılır.
- `motion`: false (ya da azaltılmış hareket): vurgu ve görünüm atlar.
- `dictionary`: Kelime anlamları: çizilen paragraflardaki her kelimenin üstünde küçük anlam.
- `hints`: "inline" (sözlük varsa varsayılan) ya da false.
- `targetLang`: Kelimelerin açıklanacağı dil (varsayılan sayfanın dili).
- `speak`: Söyleniş; varsayılan varsa sistem sesi; false: yok.
- `sayButton`: Her paragrafta "sesli oku" düğmesi (varsayılan: sözlük varsa ve ses varsa).
- `labels`: Kendi metinleriniz.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { TranscriptView } from "march/player";

export const Transcript = (p: { player: any }) => (
  <TranscriptView
    player={p.player}
    src="/podcast.whisper.json"
    speakers={{ SPEAKER_00: { name: "Mert" }, SPEAKER_01: { name: "Ece", color: "brand-pink" } }}
  />
);
```

## Sık yapılan hatalar

- Konuşan kimliklerini eşlememek: `SPEAKER_00` görürsünüz; adlarla `speakers` verin.
- Yalnız satır zamanı olan bir parça verip tam kelime vurgusu beklemek: kelimeler satır boyunca eşit yayılır; bu bir tahmindir.
- Çok uzun dökümleri sabit yükseklikli kap olmadan göstermek: görünüme kayıp sanallaşabileceği bir yükseklik verin.
