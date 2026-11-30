`configureAnnouncer`, duyurucunun seçeneklerini ayarlar: söylenen bir iletinin canlı bölgede ne kadar kalacağı,
`history()`'nin kaç ileti tutacağı ve aynı iletilerin birbirine ne kadar yakınken yok sayılacağı. Açılışta bir kez
çağırın; seçenekler mevcut olanlarla birleşir.

## Parametreler

`configureAnnouncer(config: Partial<AnnouncerConfig>)`:

- `clearAfter` (ms, varsayılan `7000`): metin göründükten bu kadar sonra bölge boşaltılır; böylece bölgeye daha geç
  ulaşan bir okuyucu eski metni okumaz. `0` metni tutar. Tek bir çağrıda `announce(text, { clearAfter })` ile
  değiştirilebilir.
- `historySize` (varsayılan `20`): `announcer.history()`'nin tuttuğu ileti sayısı, yeniden eskiye.
- `dedupeMs` (ms, varsayılan `250`): bu pencerede gelen aynı metin ve aynı politeness yok sayılır; bir yığın aynı
  güncelleme bir kez okunur. `0` kapatır.

## Nasıl çalışır

`announcerManager.configure`'ı çağırır; o da seçenekleri birleştirir ve canlı duyurucuyu kapatır (bölgeler kaldırılır,
geçmiş boşalır). Sonraki `announce` yenisini yeni seçeneklerle kurar. Bir şey kaybolmasın diye ilk duyurudan önce
yapılandırın.

## Örnek

```ts
import { configureAnnouncer, announce } from "march/managers";

// A chat app: keep messages longer and remember more of them
configureAnnouncer({ clearAfter: 12000, historySize: 100, dedupeMs: 0 });

announce("Ada'dan yeni mesaj");
```

## Sık yapılan hatalar

- Uygulama duyurmaya başladıktan sonra çağırmak: canlı bölgeler yeniden kurulur ve geçmiş kaybolur.
- Döngüde tetiklenen bir şey için `dedupeMs: 0` yapmak; okuyucu iletiyi defalarca tekrarlar.
