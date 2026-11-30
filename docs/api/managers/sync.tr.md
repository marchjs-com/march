Sync yöneticisi, kullanıcının değişiklikleri için bir giden kutusudur. Kullanıcı çevrimdışıyken (ya da sunucu hata
verirken) bir not kaydeder, bir gönderiyi beğenir ya da form gönderirse yazma işlemi `localStorage`'da tutulan bir kuyruğa
girer ve yönetici onu elinden geldiğince çabuk gönderir: sırayla, denemeler arasında büyüyen beklemelerle ve sunucunun
zaten uyguladığı bir yazmayı yok sayabilmesi için `Idempotency-Key` başlığıyla. `sync()` yöneticiyi döndürür, ilk
çağrıda oluşturur; oluşturma, önceki ziyaretten kuyrukta kalanları da gönderir.

## Ne zaman kullanılır

- Kaybolmaması gereken yazmalar: taslaklar, yorumlar, siparişler, ayarlar, "okundu işaretle".
- Çevrimdışı çalışıp sonra yetişmesi gereken uygulamalar.
- Okumalar için `net` kullan (kendi çevrimdışı beklemesi ve önbelleği var). Başarısızlığı kullanıcının hemen görmesi
  gereken anlık bir istek için doğrudan `net`'i çağır. Cihazdan hiç çıkmayan veri için `storage()` kullan.

## Nasıl çalışır

`enqueue({ url, method, body, headers, category })` kuyruğa bir öğe ekler (method varsayılanı `POST`) ve hemen
göndermeyi dener. Öğeler tek tek, en eskiden başlayarak gider: yeniden deneme bekleyen bir öğe arkasındakileri tutar,
böylece sonraki bir düzenleme önceki bir düzenlemeyi asla geçemez. Her gönderim `net` üzerinden, öğenin id'si
`Idempotency-Key` olarak, `net` düzeyinde yeniden deneme olmadan (denemeleri yönetici yönetir) ve ayarlı `timeout` ile
yapılır.

Gönderim başarısız olursa:

- 4xx cevabı (408 ve 429 hariç) sunucunun bu yazmayı reddettiği anlamına gelir; tekrar denemek işe yaramaz. Öğe `failed`
  işaretlenir, kuyrukta kalır ve sıradaki gidebilir.
- Başka her şey (ağ hatası, 5xx, 408, 429) `delay * factor^(tries-1)` ms sonra, en fazla `max` ms bekleyerek, toplam
  `count` denemeye kadar yeniden denenir; sonra öğe yine `failed` olur.

Her şey reaktiftir: `queue()`, `pending()` (gönderilecek öğeler), `failed()`, `online()`, `status()` ve `lastSync()`
JSX'te okuyabileceğin erişimcilerdir. `status()` gönderirken `"syncing"`, iş var ama bağlantı yoksa `"offline"`, iş ve
bağlantı varsa (yeniden deneme beklenirken) `"waiting"`, yalnız başarısız öğeler kaldıysa `"error"`, aksi halde `"idle"`
olur. Tekrar çevrimiçi olunca kuyruk kendiliğinden boşaltılır.

`managers` kanalındaki olaylar: `sync:queued`, `sync:sent`, `sync:retry`, `sync:failed`, `sync:synced` (kuyruk boşaldı)
ve `sync:status`.

## Parametreler ve dönüş değeri

`enqueue(istek)` kuyruğa giren `SyncItem`'ı döndürür (`id`, `url`, `method`, `body`, `tries`, `next`, `error`, `failed`).
Diğer yöntemler: `flush()` (vadesi gelen her şeyi gönder), `retry(id?)` (başarısız ya da bekleyen bir öğeyi ya da hepsini
yeniden dene), `remove(id)`, `clear()`, `dispose()`.

Ayar: `configureSync({ net, storageKey, retry: { delay, factor, max, count }, timeout })`. Varsayılanlar: uygulamanın
`net`'i, `storageKey: "m.sync"` (`null` kuyruğu yalnız bellekte tutar), delay 1000 ms, factor 2, max 60000 ms, 8 deneme,
timeout 15000 ms.

## Örnek

```tsx
import { sync } from "march/managers";
import { Button } from "march/ui";

function NoteEditor(props: { note: { id: string; text: string } }) {
  const outbox = sync();
  const save = (): void => {
    // Queued and sent now, or as soon as the connection is back
    outbox.enqueue({ url: `/api/notes/${props.note.id}`, method: "PUT", body: props.note });
  };
  return (
    <div>
      <Button on:click={save}>Save</Button>
      <p>
        {() => (outbox.pending() ? `${outbox.pending()} change(s) waiting (${outbox.status()})` : "All saved")}
      </p>
      {() => outbox.failed() > 0 && <Button on:click={() => outbox.retry()}>Retry failed saves</Button>}
    </div>
  );
}
```

## Sık yapılan hatalar

- Sunucunun tekrarlanabilir (idempotent) hale getiremediği bir yazmayı kuyruğa almak: `Idempotency-Key` yalnız API'n onu
  dikkate alıyorsa işe yarar.
- Okumalar için kullanmak: kuyruk yazmalar içindir; okumaları `net` karşılar.
- `failed()` değerini yok saymak: başarısız öğeler sen `retry()` ya da `remove()` diyene dek kuyrukta kalır.
- `storageKey: null` iken kuyruğun kalıcı olmasını beklemek: bellekte yaşar ve yeniden yüklemede kaybolur.
