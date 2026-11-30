`configureIdle`, kullanıcı hiçbir şey yapmadığında uygulamanın onu ne kadar sonra boşta sayacağını ayarlar. Boşta
yöneticisi (`idle()`) işaretçi, klavye, tekerlek, dokunma, kaydırma ve odak olaylarını izler; bunlardan hiçbiri
olmadan `timeout` milisaniye geçince `idle().idle()` true olur. Oturum ve varlık yöneticileri bunun üzerine kuruludur;
dolayısıyla burada yapılan ayar, oturumun uzamayı bırakacağı ve kullanıcının "boşta" görüneceği anı da değiştirir.

## Ne zaman kullanılır

- 60 saniyelik varsayılan uygulamanıza uymuyorsa: duvar ekranındaki bir gösterge paneli dakikalarca beklemeli, bir
  bankacılık uygulaması daha kısa beklemek isteyebilir.
- Başka olayları etkinlik sayıyorsanız (örneğin bir tuval uygulamasında `mousemove`) ya da gizli sekmelerin hemen boşta
  olmasını istiyorsanız.
- Uzun bir yükleme ya da video sırasında boşta algısını durdurmak için yeniden yapılandırmayın: `idle().pause()` ve
  `resume()` çağırın.

## Nasıl çalışır

`configureIdle(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır: zamanlayıcısı ve belge dinleyicileri
kaldırılır, `onIdle` / `onActive` / `onActivity` ile kaydedilen geri çağrılar temizlenir. Sonraki `idle()` çağrısı yeni
bir örnek başlatır. Etkinlik seyreltilir; yoğun işaretçi hareketi `throttle` ms'de en çok bir güncelleme yapar.

## Parametreler

- `config.timeout` — `idle()` true olmadan önce etkinliksiz geçecek ms. Varsayılan `60000`.
- `config.events` — etkinlik sayılacak DOM olay adları; belgede yakalama aşamasında dinlenir. Varsayılan `pointerdown`,
  `pointermove`, `keydown`, `wheel`, `touchstart`, `scroll`, `focusin`. Verdiğiniz liste varsayılanın yerine geçer.
- `config.throttle` — etkinlik bu kadar ms'de en çok bir kez işlenir. Varsayılan `250`.
- `config.hiddenIsIdle` — `true`: gizlenen sekme hemen boşta olur. `false` (varsayılan): yalnız `timeout` sonra boşta
  olur; sekmeye dönmek etkinlik sayılır.

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureIdle, idle } from "march/managers";

// Idle after 5 minutes; a hidden tab counts as idle straight away
configureIdle({ timeout: 5 * 60_000, hiddenIsIdle: true });

idle().onIdle(() => player.pause());
idle().onActive((idleFor) => console.log(`back after ${idleFor} ms`));
```

## Sık yapılan hatalar

- `onIdle` geri çağrıları eklendikten sonra yapılandırmak: temizlenirler; yeniden kaydedin.
- `events` içine yalnız kendi olayınızı koymak: kaydırma ve yazma artık etkinlik sayılmaz.
