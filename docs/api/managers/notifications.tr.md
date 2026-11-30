`notifications()`, bildirim yöneticisinin örneğini döndürür: kullanıcıya bir mesajı doğru yoldan gösteren tek bir
`notify()` çağrısı ve gösterilen her şeyin küçük bir gelen kutusu. Sekmen öndeyken mesaj uygulama içi bir toast olarak
çıkar. Sekme gizliyse ve kullanıcı tarayıcı bildirimlerine izin verdiyse bunun yerine sistem bildirimi çıkar; böylece biten
bir yükleme başka pencereye geçmiş birine de ulaşır.

## Ne zaman kullanılır

- Arka planda bir şeyin bittiğini ya da olduğunu söylemek: "Dışa aktarma hazır", "Yeni mesaj".
- Okunmamış sayısı ve geçmiş listesi olan bir zil simgesi (`inbox()`, `unread()`).
- Kullanıcı eylemine bağlı geçici mesaj ("Kaydedildi"): `march/ui`'daki `toast(...)` daha basittir.
- Engelleyici soru: iletişim penceresi (dialog) kullan.

## Nasıl çalışır

Örnek ilk çağrıda oluşturulur ve uygulama boyunca yaşar; `request()` çağırana kadar tarayıcıdan izin istenmez.

`notify(opts)` bir kanal seçer:

1. tarayıcı destekliyorsa, izin `"granted"` ise ve `via: "native"` verilmişse ya da yapılandırma izin veriyorsa sistem
   bildirimi (`native: "hidden"`, varsayılan, yalnızca sayfa gizliyken; `"always"`; `"never"`);
2. aksi halde toast köprüsü (`config.toast`, varsayılan March'ın `toast`'ı); ancak `via: "native"` ile sistem bildirimi
   zorlanıp gösterilemediyse toast da çıkmaz;
3. yoksa hiçbir şey gösterilmez.

Her çağrı, ne olursa olsun, nasıl çıktığıyla (`via`: `"native"`, `"toast"` ya da `"none"`) gelen kutusuna yazılır. Kutu en
yeni `keep` kaydı (varsayılan 50) tutar.

## Üyeler

- `notify(opts)` `NotificationRecord` döndürür. Seçenekler: `title` (zorunlu), `body`, `tag` (aynı etiket önceki sistem
  bildirimini değiştirir), `icon`, `kind` (toast tonu, varsayılan `"info"`), `onClick` (sistem bildirimine ya da toast'ın
  eylem düğmesine tıklanınca çalışır), `actionLabel` (varsayılan "Open"), `via` (`"auto" | "native" | "toast"`), `silent`.
- `permission()`: tarayıcı izni, tepkisel.
- `request()`: izin ister ve sonucu döndürür. Bir tıklamadan çağır.
- `inbox()`: en yeni başta, tepkisel. `unread()`: okunmamış sayısı. `markRead(id?)`: biri ya da kimliksiz hepsi.
  `clear()`: kutuyu boşaltır.
- Olaylar: `notification:show` (`{ id, via }`), `notification:click` (`{ id }`), `notification:read`.

## Örnek

```tsx
import { notifications, configureNotifications } from "march/managers";

configureNotifications({ native: "hidden", keep: 100 });

export function ExportButton() {
  const n = notifications();
  return (
    <>
      <button on:click={() => n.request()}>Allow desktop alerts</button>
      <button on:click={() => n.notify({ title: "Export ready", body: "report.pdf", onClick: () => open("/files/report.pdf") })}>
        Run export
      </button>
      <span>{n.unread()} unread</span>
    </>
  );
}
```

## Sık yapılan hatalar

- `request()`'i sayfa yüklenirken çağırmak: tarayıcılar tıklamayı izlemeyen istemleri yok sayar.
- Sekme görünürken sistem bildirimi beklemek: varsayılan yapılandırmada toast olur.
- `configureNotifications` ile ayarı değiştirip eski örneği bir değişkende tutmak: yapılandırma yöneticiyi yeniden kurar ve
  gelen kutusu boş başlar; `notifications()`'ı her seferinde oku.
