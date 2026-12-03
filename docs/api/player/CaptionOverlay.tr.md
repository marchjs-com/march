`CaptionOverlay`, altyazıları bir videonun ya da herhangi bir şeyin üzerine çizer: şu an görünen ipucu, birkaç dil parçasından biriyle, çift altyazı için altına ikinci bir dil dizilerek. Dosyanın verdiği konumu izler (WebVTT `line`, `position` ve `align`, ASS demirleri, dikey yazı), konuşan adlarını ve ses ipuçlarını gösterir; kelimeleri sözlük anlamı ve söyleniş için düğmeye çevirebilir.

## Ne zaman kullanılır

- Bir `Media` ya da `VideoPlayer` üstünde (oynatıcı zaten birini içerir) ya da kendi resminizin üstünde altyazı.
- Dil öğrenme: iki dil, kelimelerin üstünde anlamlar, bir söyleniş düğmesi.
- Bir yuvadan ya da konuşma tanıyıcıdan canlı altyazı.
- Listede yalnız şarkı sözü için `LyricsView`; yalnız tam metin için `TranscriptView` kullanın.

## Nasıl çalışır

Resmin üstünde konumlanmış bir kutunun içine koyun. Ona bir `player` (`march/av`'dan) ya da `time`, ve `tracks` (`march/captions`'ın herhangi bir biçiminde adresler) ya da hazır bir `track` verin. İzleyicinin görünümü (yazı tipi, boyut, renkler, kutu, kenar ve konum) `captionPrefs()`'ten `--m-cap-*` değişkenleriyle gelir; `CaptionSettings` onu canlı önizlemeyle düzenler.

Diğer yetenekler: kutuyu görüntüye gömülü yazıdan uzaklaştıran "akıllı konum" (`detectTextBands()` ve `avoidShift()`), konuşan etiketleri ve ses ipuçları (`cueSpeaker()`, `isSoundCue()`), kelimeleri düğme yapan `onWord`, anlam gösteren `dictionary` (`lookupWord()`) ve `live` kaynakları (`connectLive()` ve `rollLines()`).

## Prop'lar

- `tracks`: Dil parçaları (varsayılan: `player.item()` altyazı parçaları).
- `track`: `tracks` yerine tek ayrıştırılmış parça.
- `lang`: Gösterilen dil; null ya da "off" altyazıyı gizler.
- `secondLang`: Birincinin altına dizilen ikinci dil (çift altyazı).
- `player`: Zamanı ipuçlarını süren oynatıcı (march/av).
- `time`: Zaman, saniye (oynatıcı yokken).
- `video`: `avoid="auto"` için video (varsayılan: oynatıcının öğesi).
- `settings`: Uygulamanın zorladığı görünüm ayarları (kayıtlıların önüne geçer).
- `storageKey`: İzleyici görünümünün kayıt anahtarı (varsayılan "m-captions"); false: kaydedilmez.
- `speakers`: Konuşan adları: "chip" (renkli ad), "label" ("[MERT]") ya da false.
- `sdh`: SDH: false konuşan adlarını ve sesleri gizler; ya da `{ speakers, sounds }`.
- `soundIcon`: Ses ipucunun önündeki simge: müzikte ♪, değilse 🔊; metin, düğüm ya da false.
- `onWord`: Her kelimeyi bir düğme yapar: `(word, cue, lang)` (sözlük, çeviri balonu).
- `avoid`: Uzak durulacak gömülü yazı: dikdörtgenler (karenin 0–1'i), zamana göre işlev ya da "auto".
- `avoidEvery`: `avoid="auto"` için kare bakışları arasındaki saniye (varsayılan 2).
- `live`: Canlı altyazı: ws:/wss: adresi, olay akışı adresi, async iterable ya da geri çağrılı kaynak.
- `liveLines`: Canlı altyazının kayan satır sayısı (varsayılan 2).
- `liveHold`: İleti gelmezse canlı altyazı bu kadar ms sonra silinir (varsayılan 6000; 0: hiç).
- `animation`: Bir ipucunun girişi: "fade" (varsayılan), "rise", "none" ya da `(el, cue) => …`.
- `motion`: false (ya da azaltılmış hareket): ipuçları anında gelir ve yer değiştirir.
- `announce`: Yeni ipuçlarını kibar canlı bölgeyle okut (varsayılan false).
- `colors`: Dosyadaki renkleri koru (varsayılan true).
- `inline`: Üst öğeyi örtmek yerine sayfada akar.
- `onCue`: Gösterilen ipuçları değişince onlarla çağrılır.
- `onError`: Bir parça dosyası yüklenemedi ya da canlı kaynak düştü.
- `dictionary`: Kelime anlamları: `(kelime, { lang, cue, target }) => anlam | null` (kelime başına önbellekli); kelimeler anlam balonu açan düğmeler olur.
- `hints`: Anlamların gösterimi: "popover" (varsayılan), "inline" (her kelimenin üstünde küçük anlam da) ya da false.
- `targetLang`: Kelimelerin açıklanacağı dil (varsayılan `secondLang`, yoksa sayfanın dili).
- `speak`: Söyleniş `(metin, dil)`; varsayılan: varsa sistem sesi (konuşulan kelime vurgulanır); false: yok.
- `sayButton`: Her ipucunda "satırı seslendir" düğmesi (varsayılan: kelimeler düğmeyse ve ses varsa).
- `labels`: Kendi metinleriniz.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { Media } from "march/ui";
import { CaptionOverlay } from "march/player";

export const Clip = (p: { player: any }) => (
  <div style={{ position: "relative" }}>
    <Media kind="video" src="/clip.webm" />
    <CaptionOverlay
      player={p.player} lang="tr" secondLang="en"
      tracks={[{ lang: "tr", label: "Türkçe", src: "/clip.tr.vtt" }, { lang: "en", label: "English", src: "/clip.en.vtt" }]}
    />
  </div>
);
```

## Sık yapılan hatalar

- Konumlanmamış bir kutuya koymak: en yakın konumlanmış atayı doldurur; sarmalayıcıya `position: relative` verin.
- Her çizimde yeni işlev üreten bir `dictionary` vermek: sonuçlar işlev başına önbelleğe alınır; her çizim her kelimeyi yeniden arar.
- Ortamı oynatmasını beklemek: yalnız çizer; oynatıcı sizindir.
