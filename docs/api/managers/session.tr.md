`session()`, oturum yöneticisinin örneğini döndürür. Açık oturumun ne kadar daha süreceğini izler: bir bitiş zamanı, geri
sayım, bitmeden kısa süre önce uyarı, kullanıcı etkinken isteğe bağlı uzatma ve uygulamanın bütün açık sekmelerinde aynı
bitiş zamanı. Kimseyi oturum açtırmaz ve sunucuyla konuşmaz: kendi girişinden sonra sen başlatırsın, çıkış yaptıran bir
`onExpire` geri çağrısı verirsin.

## Ne zaman kullanılır

- "2 dakika sonra oturumun kapanacak. Açık kalsın mı?" pencereleri.
- Belirli bir hareketsizlikten sonra kullanıcıyı tüm sekmelerde birden çıkarmak.
- Kalan süreyi göstermek (`remaining()`), örneğin bankacılık ya da yönetim ekranında.
- Sunucuda token yenilemek: bu senin kimlik doğrulama kodunun işidir; başarılı yenilemeden sonra `extend()` çağır.

## Nasıl çalışır

`start()`'a kadar hiçbir şey çalışmaz. `start(duration?)`, bitişi şimdi + yapılandırılmış `duration` (varsayılan 30 dakika;
ya da verdiğin süre) olarak ayarlar. Oturum etkinken bir saniyelik tik `remaining()`'i günceller ve bitişi kontrol eder.

- `warning()`, `remaining()` pozitif ve en çok `warnBefore` (varsayılan 2 dakika) iken true'dur. `session:warn` olayı
  pencereye girildiğinde bir kez tetiklenir.
- Bitişte oturum bir kez sona erer: `expired()` true, `active()` false olur, `session:expire` tetiklenir ve `onExpire`
  çalışır. `start()` yenisini başlatır.
- `extend()` bitişi şimdi + süre olarak kaydırır (etkin oturum yoksa bir şey olmaz). `extendOnActivity` (varsayılan true)
  iken boşta yöneticisinin bildirdiği kullanıcı etkinliği oturumu kendiliğinden uzatır; en çok `extendEvery` (30 sn)
  içinde bir kez ve uyarı sırasında asla: o sırada yalnızca açık `extend()` sayılır, yani fareyi oynatmak kullanıcının
  yanıtlaması gereken pencereyi kapatmaz.
- `end()` çıkıştır: oturumu burada ve diğer sekmelerde bitirir.
- Sekmeler bitişi `storageKey` altında `localStorage` ile paylaşır (varsayılan `"m.session"`; `null` = yalnızca bu sekme):
  bir sekmede uzatmak hepsini uzatır, sonradan açılan sekme çalışan oturuma katılır.

Olaylar: `session:start`, `session:extend` (`{ expiresAt }`), `session:warn` (`{ remaining }`), `session:expire`,
`session:end`.

## Örnek

```tsx
import { session, configureSession } from "march/managers";
import { Dialog, Button } from "march/ui";

configureSession({
  duration: 30 * 60_000,
  warnBefore: 2 * 60_000,
  onExpire: () => { signOut(); location.assign("/login"); },
});

// After a successful sign-in:
session().start();

export function SessionGuard() {
  const s = session();
  return (
    <Dialog open={s.warning} title="Still there?">
      <p>You will be signed out in {Math.ceil(s.remaining() / 1000)} s.</p>
      <Button on:click={() => s.extend()}>Stay signed in</Button>
    </Dialog>
  );
}
```

## Sık yapılan hatalar

- Çıkışın kendiliğinden olmasını beklemek: `onExpire` ver.
- Girişten sonra `start()` çağırmayı unutmak; ya da her sayfada tekrar çağırıp saati sıfırlamak.
- Bunu güvenlik saymak: bitiş tarayıcıdadır; sunucu da oturumu sonlandırmalıdır.
