`VideoPlayer`, March denetimleriyle bir videodur. Çubuk medya denetimlerinden (`PlayButton`, artı ya da eksi 10 saniye, `VolumeControl`, `TimeDisplay`, bölümlü, aralıklı, işaretli ve sprite küçük resimli `Seekbar`, `SpeedControl`, bir altyazı menüsü, bir ayarlar menüsü, resim içinde resim ve tam ekran) oluşur ve altyazıları `CaptionOverlay` çizer.

## Ne zaman kullanılır

- Altyazı, bölüm, kalite seçimi ya da resim içinde resim gereken bir sayfadaki her video.
- Kendi katmanları ve yan panelleri olan video (girişi atla, bölümler).
- Yalnız ses için `AudioPlayer` kullanın. Yalın bir `<video>` önerilmez: onun için `Media` kullanın.

## Nasıl çalışır

Video çalarken ve hiçbir şey kımıldamazken arayüz solar; tam ekran bütün oynatıcıyı alır (altyazılar, katmanlar ve paneller kalır). Hareketler insanların bildikleridir: bir yana çift dokunmak artı ya da eksi 10 saniye (dalga ve balon; daha çok dokunuş toplanır), önizlemeyle taramak için yana kaydırmak, 2x için basılı tutmak, arayüzü göstermek (dokunmatik) ya da oynatmak (fare) için dokunmak. Kaynaklar tek bir `src` ya da kalite seçimi için yükseklikli bir `sources` listesi olabilir; `tracks` altyazı dosyalarıdır, `chapters` ve `thumbnails` WebVTT dosyalarından gelir, `poster` ilk resimdir. Çubuğun her bölgesi bir yuvadır (`overlay`, `panel` ve daha fazlası) ve bir yuvada çizilen parça, `march/av`'dan `usePlayer()` ile oynatıcıyı bulur. `onReady` oynatıcıyı alır.

## Prop'lar

- `src`: Video adresi (YouTube / Vimeo bağlantısı güvenli gömmeyi gösterir).
- `sources`: Aynı videonun kaliteleri; tarayıcının oynatabildiği ilki başlar.
- `item`: `src` yerine bütün bir öğe (başlık, kapak, bölümler, parçalar, küçük resimler).
- `player`: Kullanılacak var olan denetleyici (march/av); oynatıcı onu kapatmaz.
- `poster`: Oynamadan önceki görsel (varsayılan: öğenin kapağı).
- `title`: Videonun başlığı: bölgenin adı, varsayılan `top`, kilit ekranı.
- `tracks`: Altyazı dilleri; varsayılan öğenin parçaları.
- `lang`: Gösterilen altyazı dili; null: kapalı.
- `onLangChange`: Yeni altyazı diliyle çağrılır.
- `chapters`: Bölümler ya da WebVTT bölüm dosyası adresi.
- `thumbnails`: Seekbar önizleme kareleri: WebVTT küçük resim dosyası adresi, kareler ya da false.
- `ranges`: Seekbar'da vurgulanan aralıklar.
- `marks`: Seekbar'da yer imleri / zamanlı yorumlar.
- `aspect`: Kutu oranı: "16 / 9", 1.5 ya da "auto" (videonun kendi oranı, varsayılan).
- `fit`: Görüntü kutuyu nasıl doldurur: "contain" (varsayılan) ya da "cover".
- `autoplay`: Oynatmaya başla (tarayıcılar sessizken izin verir).
- `muted`: Sessiz başla.
- `loop`: Sonunda baştan çal (ayarlar menüsünde de).
- `preload`: <video> ön yükleme ipucu (varsayılan "metadata").
- `crossOrigin`: <video> crossorigin özniteliği.
- `chrome`: Denetim çubuğu: false kaldırır (hareketler, tuşlar ve yuvalar kalır).
- `controls`: Çubuğun gösterdiği denetimler: true (hepsi), false ya da ad listesi.
- `idleMs`: Oynarken denetimlerin gizlenmesinden önceki hareketsiz ms (varsayılan 2500; 0: hiç gizlenmez).
- `skip`: ± düğmelerinin, J / L'nin ve çift dokunuşun atladığı saniye (varsayılan 10).
- `gestures`: Görüntü üzerindeki hareketler: true (hepsi), false ya da liste.
- `holdRate`: Basılı tutarken hız (varsayılan 2).
- `swipeRange`: Tam genişlikte kaydırmanın taşıdığı saniye (varsayılan: süre, en çok 120).
- `keys`: Odak içerideyken oynatıcı tuşları; false: yok.
- `mediaSession`: Kilit ekranı / kulaklık düğmeleri (varsayılan true).
- `resume`: Kalınan yerden başla.
- `top`: Üst çubuk (denetimlerle gizlenir); varsayılan başlık; false: yok.
- `overlay`: Görüntünün üstünde, denetimlerin altında katman; boştayken kalır.
- `center`: Orta: büyük oynat düğmesinin yerine; false: yok.
- `controlsStart`: Çubuğun sol grubunun sonunda.
- `controlsEnd`: Çubuğun sağ grubunun başında.
- `download`: Sağ grupta indirme / çevrimdışı düğmesi.
- `panel`: Yan panel (dar oynatıcıda alt sayfa); tam ekranda kalır.
- `end`: Video bitince gösterilir.
- `spinner`: Tampon göstergesi: true (Spinner), false ya da düğümünüz.
- `spinnerDelay`: Göstergeden önce beklenen ms (varsayılan 300).
- `animations`: Değiştirilecek ya da kapatılacak adlı animasyonlar.
- `motion`: false (ya da azaltılmış hareket): solma, halka, belirme yok.
- `labels`: Kendi metinleriniz.
- `onReady`: Denetleyiciyle bir kez çağrılır.
- `onTimeUpdate`: Zaman (oynarken her karede).
- `onChapter`: Zamanın altındaki bölüm değişti.
- `onCue`: Gösterilen altyazılar değişti.
- `onControlsVisibleChange`: Denetimler göründü ya da gizlendi.
- `onError`: Oynatma ya da yayın hatası (metni).
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { VideoPlayer } from "march/player";

export const Clip = () => (
  <VideoPlayer
    src="/clip.webm" poster="/clip.jpg"
    tracks={[{ lang: "tr", label: "Türkçe", src: "/clip.tr.vtt", default: true }]}
    chapters="/clip.chapters.vtt" thumbnails="/clip.thumbs.vtt"
  />
);

// quality choice
export const Adaptive = () => (
  <VideoPlayer sources={[{ src: "/a-1080.webm", height: 1080 }, { src: "/a-480.webm", height: 480 }]} />
);
```

## Sık yapılan hatalar

- Altyazıların tarayıcının doğal oynatmadığı bir biçimde olması: WebVTT olmaları gerekmez; `march/captions`, `tracks` üzerinden pek çok biçimi okur.
- `poster` vermeyi unutmak: video yüklenmeden ilk kare siyah olabilir.
- Sesli otomatik oynatma kullanmak: tarayıcılar engeller; sessiz başlatın ya da bir jesti bekleyin.
