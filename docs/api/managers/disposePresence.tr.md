`disposePresence()` varlık (presence) yöneticisini kapatır. Yönetici boşta kalma süresini, sekme görünürlüğünü ve bağlantıyı
tek durumda (active, idle, away, offline) birleştirir, kullanıcının diğer sekmeleriyle paylaşır ve sunucuna bildirir.
`disposePresence()` bunların hepsini durdurur ve örneği unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Çıkış yaparken: sunucuya bu kullanıcının aktif olduğunu söylemeyi bırakmak.
- Test temizliği.
- `report`, `heartbeat` ya da `shareTabs` değiştirmek: **configurePresence** senin yerine dispose eder.

## Nasıl çalışır

İki reaktif etkiyi (bu sekmenin durumunu yayınlayanı ve `report`'u çağırıp `presence:change` yayınlayanı) durdurur, iki
sekmeler arası mesaj işleyicisinin kaydını siler, kalp atışı aralığını temizler ve pencere `online` / `offline`
dinleyicilerini kaldırır. Sunucuya "offline" mesajı gitmez; diğer sekmeler bu sekmenin yokluğunu fark edene kadar aldıkları son
durumu tutar. Sekme listesi ve sunucudan gelen `peers()` örneğin içinde yaşar ve kaybolur, bu yüzden `setPeer(...)`'ı yeniden
çağır. Idle ve Window ayrı yöneticilerdir, dispose edilmezler.

## Örnek

```ts
import { presence, configurePresence, disposePresence } from "march/managers";

configurePresence({ report: (state) => socket.send({ type: "presence", state }), heartbeat: 30_000 });
console.log(presence().state());      // "active"

async function signOut() {
  socket.send({ type: "presence", state: "offline" });   // tell the server yourself
  disposePresence();                                     // stop heartbeats and tab messages
}
```

## Sık yapılan hatalar

- Dispose'un "offline" bildirmesini beklemek: hiçbir şey göndermez; öncesinde kendin gönder.
- Sonraki `presence()` sonrasında `peers()`'in boş olduğunu unutmak: soketinden yeniden besle.
