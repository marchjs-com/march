`feedKey(feed)`, bir podcast beslemesinin kalıcı anahtarını döndürür: adresi, yoksa `guid` değeri, o da yoksa başlığı. `PodcastApp`, abonelikleri, kalınan yerleri, dinlendi işaretlerini ve her programın hızını hatırlamak için bunu kullanır.

## Ne zaman kullanılır

- Program başına kendi saklamanız için: favoriler, notlar, indirme durumu.
- Abonelik listenizi (`PodcastApp`'in `feeds` ve `onSubscribe` değerleri) uygulamanın kaydettikleriyle uyumlu tutmak.
- Bir bölümün kimliği değildir: bölümün `guid` ya da `src` değerini kullanın.

## Parametreler

- `feed`: bir `PodcastFeed` (`url?`, `guid?`, `title`).

## Dönüş değeri

Bir metin: boş değilse `feed.url`, yoksa `feed.guid`, yoksa `feed.title`. Sonuç normalleştirilmez; iki farklı adresten alınan aynı besleme iki anahtar alır.

## Örnek

```tsx
import { feedKey } from "march/player";

feedKey({ title: "Gece Yarısı", url: "https://example.com/feed.xml" }); // "https://example.com/feed.xml"
feedKey({ title: "Gece Yarısı", guid: "abc-123" }); // "abc-123"
feedKey({ title: "Gece Yarısı" }); // "Gece Yarısı"

const favourites = new Set<string>();
const toggle = (feed: Parameters<typeof feedKey>[0]) => {
  const k = feedKey(feed);
  favourites.has(k) ? favourites.delete(k) : favourites.add(k);
};
```

## Sık yapılan hatalar

- Adres varken başlığı anahtar yapmak: başlıklar değişir; `feedKey` zaten adresi tercih eder.
- `"/podcast.xml"` ve mutlak adres olarak verilen bir beslemenin anahtarlarını karşılaştırmak: farklıdır. Kendi saklamanız için tek bir biçim seçin.
