`PodcastApp`, verdiğiniz beslemeler üzerinde eksiksiz bir podcast uygulamasıdır: programlar kitaplığı (yeni bölüm sayısıyla kapaklar), bir program sayfası (kapak, yazar, kategoriler, açıklama, takip ve destek düğmeleri ve bölümler), bir bölüm sayfası, sıradaki kuyruğu ve altta kalan bir mini oynatıcı. Bizim hiçbir hizmetimiz yoktur: beslemeler prop'larınızdan gelir.

## Ne zaman kullanılır

- Kaldığı yerden devam, dinlendi işaretleri, arama ve döküm içeren bir podcast bölümü ya da eksiksiz dinleme uygulaması.
- Medya bileşenlerinin birlikte yaptığı her şeyin gösterimi.
- Yalnız tek oynatıcı için `AudioPlayer`, yalnız liste için `Playlist` kullanın.

## Nasıl çalışır

Ona `feeds` (adresler, `march/av/podcast` ile ayrıştırılır, ya da hazır besleme nesneleri) ya da kendi `loadFeed` işlevinizi verin. Program sayfası her bölümü yeni, dinlendi ya da ince ilerleme çizgisiyle devam ediyor diye işaretler, sıralar (yeni ya da eski), süzer (tümü, dinlenmemiş, devam eden) ve arar. Bölüm sayfası program notlarını güvenle çizer (`notesNodes()`, her `12:34` atlayan bir bağlantıdır), resimli bölümleri, `TranscriptView` içinde dökümü, kişileri, destek bağlantılarını ve öne çıkanları gösterir. Kuyruk bir `Playlist`'tir; mini oynatıcı `variant="mini"` ile `AudioPlayer`'dır. Kaldığı yerler, dinlendi işaretleri, abonelikler ve her programın hızı `storageKey` altında hatırlanır; bir programın anahtarı `feedKey()`'dir. `onSubscribe` kendi abonelik listenizi tutmanızı sağlar; `download` bölüm başına bir düğme çizebilir.

## Prop'lar

- `feeds`: Programlar: ayrıştırılmış beslemeler ya da besleme adresleri.
- `loadFeed`: Besleme adresini yükler (varsayılan `loadFeed`).
- `player`: Var olan bir MediaPlayer.
- `virtual`: <audio> yok: zaman kendi akar (önizleme, test).
- `view`: Başlangıç görünümü.
- `onNavigate`: Her gezinmede çağrılır.
- `addFeed`: Kütüphanede besleme adresi alanı.
- `onSubscribe`: Bir programı takip et.
- `onUnsubscribe`: Takibi bırak.
- `onPlay`: Bir bölüm başladı.
- `played`: Dinlenen bölüm kimlikleri.
- `setPlayed`: played'i geri yazar.
- `storageKey`: Dinlenme ve hızların yerel depo anahtarı.
- `resume`: Her bölümü kaldığı yerden başlat.
- `rememberSpeed`: Program başına hızı hatırla.
- `newDays`: Bu kadar gün yeni ve başlanmamış bölümler "Yeni".
- `sort`: Bölüm listesinin ilk sırası.
- `filter`: İlk süzgeç.
- `search`: Bölüm arama kutusu.
- `sorting`: Sıralama düğmesi.
- `filtering`: Süzgeç düğmesi.
- `transcript`: Döküm sekmesi.
- `chapters`: Bölüm başlıkları sekmesi.
- `timestamps`: Notlardaki "12:34"ü atlama bağlantısı yap.
- `download`: Bölüm başına indirme denetimi.
- `row`: Kendi bölüm satırınız.
- `notes`: Kendi bölüm notlarınız.
- `miniPlayer`: Mini oynatıcı: false gizler ya da AudioPlayer seçenekleri.
- `header`: Başlık çubuğu: false gizler, düğüm değiştirir.
- `motion`: Hareket: false sayfaları durgun tutar.
- `animations`: Adlı animasyonlar: `page`.
- `labels`: Kendi metinleriniz.
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { PodcastApp } from "march/player";

// feeds by url: parsed in the browser
export const Basic = () => <PodcastApp feeds={["/media/podcast.xml"]} />;

// your own subscription list and a download button per episode
let $subs = ["/media/podcast.xml"];
export const Mine = () => (
  <PodcastApp
    feeds={() => $subs}
    onSubscribe={(f) => ($subs = [...$subs, f.url])}
    download={(item) => <a href={item.src} download>Download</a>}
  />
);
```

## Sık yapılan hatalar

- CORS olmayan başka sitelerin beslemelerini kullanmak: tarayıcı engeller; `loadFeed` ile sunucunuzdan yükleyin.
- Sürümler arasında `storageKey` değiştirmek: kayıtlı konumlar ve dinlendi işaretleri kaybolur.
- Sesi barındırmasını ya da indirmesini beklemek: beslemelerdeki ek adreslerini çalar.
