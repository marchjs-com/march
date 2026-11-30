`configureSession`, oturumun kurallarını ayarlar: ne kadar süreceği, bitmeden önce ne zaman uyarılacağı, etkinliğin
oturumu uzatıp uzatmayacağı ve süre dolunca ne olacağı. Oturum yöneticisi (`session()`) tek bir bitiş zamanı tutar ve
bunu açık tüm sekmelerle paylaşır: bir sekmede uzatmak hepsini uzatır, bir sekmede çıkış yapmak hepsini çıkarır.
Kimseyi giriş yaptırmaz; kendi girişinizden sonra `start()` çağırırsınız ve geri sayım oradan başlar.

## Ne zaman kullanılır

- Sunucu oturumunuz bilinen bir süre sürüyorsa (15 dakika, 8 saat) ve arayüz buna uymalıysa; "oturum açık kalsın mı?"
  uyarısı ve süre bitince çıkışla.
- Oturumun etkinlikle değil yalnız açık eylemle uzamasını istiyorsanız: `extendOnActivity: false`.
- Varsayılan 30 dakikayla durum çubuğunda `session().remaining()` kullanmak için yapılandırma gerekmez.

## Nasıl çalışır

`configureSession(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır (zamanlayıcı ve depolama dinleyicisi
kalkar); sonraki `session()` çağrısı yenisini kurar. `storageKey` tanımlıysa süren oturum oradan yeniden alınır ve bitiş
zamanı korunur; `null` ise kaybolur. Oturum açıkken saniyelik bir vuruş `remaining()` değerini günceller, son
`warnBefore` ms içinde `warning()` değerini true yapar ve sıfırda oturumu bitirir, `expired()` değerini ayarlar ve
`onExpire`'ı bir kez çağırır. `extendOnActivity` ile boşta yöneticisinden gelen etkinlik bitişi şimdi + süre'ye iter;
en çok `extendEvery` ms'de bir. Uyarı sırasında etkinlik uzatmaz; kişi `extend()` ile eylemde bulunmalıdır.

## Parametreler

- `config.duration` — oturum uzunluğu, ms. Varsayılan `1800000` (30 dakika). `start(ms)` bunu geçersiz kılabilir.
- `config.warnBefore` — `warning()` bitişten bu kadar ms önce true olur. Varsayılan `120000` (2 dakika).
- `config.extendOnActivity` — etkinlik oturumu uzatır (uyarı sırasında hariç). Varsayılan `true`.
- `config.extendEvery` — iki etkinlik uzatması arası en az ms. Varsayılan `30000`.
- `config.storageKey` — bitiş zamanını sekmeler arasında paylaşan `localStorage` anahtarı; `null` yalnız bu sekme.
  Varsayılan `"m.session"`.
- `config.onExpire` — süre dolunca bir kez çağrılan `() => void` (çıkış, yönlendirme). Varsayılan `null`.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { configureSession, session } from "march/managers";
import { Dialog, Button } from "march/ui";

configureSession({ duration: 15 * 60_000, warnBefore: 60_000, onExpire: () => signOut() });
// after a successful login
session().start();

<Dialog open={session().warning} title="Still there?">
  <p>You will be signed out in {Math.ceil(session().remaining() / 1000)} s.</p>
  <Button on:click={() => session().extend()}>Stay signed in</Button>
</Dialog>
```

## Sık yapılan hatalar

- `start()` çağırmayı unutmak: siz çağırana kadar hiçbir şey geri saymaz.
- Bunun sunucuyla aynı olacağını sanmak: gerçek bitişi sunucu belirler; `duration` değerini ona uydurun.
- Oturum sürerken yeniden yapılandırmak: `storageKey` tanımlıysa zamanlayıcı ortak bitiş zamanından yeniden başlar.
