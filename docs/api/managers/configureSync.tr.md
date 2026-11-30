`configureSync`, senkron yöneticisinin gönderilemeyen kullanıcı değişikliklerini nasıl saklayıp yeniden deneyeceğini
ayarlar. Yönetici (`sync()`) yazıların (POST, PUT, DELETE…) kalıcı bir kuyruğunu tutar. Bağlantı gelince bunları `net`
üzerinden sırayla, denemeler arasında büyüyen beklemelerle ve her öğe için bir `Idempotency-Key` başlığıyla gönderir;
böylece yeniden denenen bir yazıyı gören sunucu onu iki kez uygulamaz. Okumalar `net`'te kalır; bu, kullanıcının
değiştirdikleri içindir.

## Ne zaman kullanılır

- Varsayılan dışında `net` örnekleri kullanıyorsanız (başka taban URL ya da kimlik doğrulama): `net` olarak verin.
- Farklı bir yeniden deneme ritmi istiyorsanız: başlangıç beklemesi, büyüme, en uzun bekleme ya da deneme sayısı.
- Kuyruk yeniden yüklemede kalmasın (`storageKey: null`) ya da başka anahtar kullansın istiyorsanız.
- Varsayılanlarla kuyruğa eklemek ve göndermek için yapılandırma gerekmez.

## Nasıl çalışır

`configureSync(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır (dinleyiciler ve zamanlayıcılar kalkar);
sonraki `sync()` çağrısı yenisini kurar; o da saklı kuyruğu okur ve zamanı gelenleri gönderir. `enqueue(req)` bir öğe
ekler ve çevrimiçiyse hemen gönderir. Öğe `offline: "fail"`, `net`'in kendi yeniden denemesi olmadan ve ayarlı
zaman aşımıyla gönderilir; hata olursa sonraki deneme `delay` ms sonraya (her yeni hatada `factor` ile çarpılarak), en çok `max` ile sınırlı
planlanır. `count` deneme sonra ya da 4xx cevabında (408 ve 429 hariç; bunlar yeniden denenir) öğe `failed`
işaretlenir ve siz `retry(id)` ya da `remove(id)` yapana kadar kuyrukta kalır. `status()` `"idle"`, `"syncing"`,
`"offline"`, `"waiting"` ya da `"error"` olur.

## Parametreler

- `config.net` — göndermede kullanılan `Net` örneği. Varsayılan `null`: uygulamanın `net`'i.
- `config.storageKey` — kuyruğun `localStorage` anahtarı; `null` bellekte tutar (yeniden yüklemede kaybolur).
  Varsayılan `"m.sync"`.
- `config.retry` — `{ delay, factor, max, count }`: ilk bekleme, büyüme çarpanı, en uzun bekleme (ms) ve vazgeçmeden
  önceki deneme sayısı. Varsayılan `{ delay: 1000, factor: 2, max: 60000, count: 8 }`. Nesnenin tamamını verin.
- `config.timeout` — istek başına zaman aşımı, ms. Varsayılan `15000`.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureSync, sync } from "march/managers";

configureSync({ retry: { delay: 2000, factor: 2, max: 120_000, count: 5 } });

// The note is saved locally in the UI at once; the server gets it now or when we are back online
sync().enqueue({ url: "/api/notes", method: "POST", body: { text: "Buy milk" } });

const label = () => (sync().pending() > 0 ? `${sync().pending()} waiting` : "All saved");
```

## Sık yapılan hatalar

- `{ count: 3 }` gibi kısmi `retry` vermek: nesne varsayılanın yerine geçer, diğer alanlar eksik kalır.
- `Idempotency-Key`'e uymayan, güvenle tekrarlanamayan yazıları kuyruğa koymak.
- Okumalar için kullanmak: onlar için `net` kullanın.
