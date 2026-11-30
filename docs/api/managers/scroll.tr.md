`scroll()`, kaydırma yöneticisinin örneğini döndürür: sayfanın kaydırılmasıyla ilgili her şey tek yerde. Güncel konum, yön
ve ilerleme tepkisel değerler olarak; iletişim pencereleri ve çekmeceler için sayfanın zıplamasına yol açmayan kaydırma
kilidi; sonra geri dönmek için kayıtlı kaydırma konumları; sabit başlığın altına kaydıran `to()`; ve hangi bölümün
okunduğunu bilen scrollspy.

## Ne zaman kullanılır

- Okuma ilerleme çubuğu, kaydırınca beliren "yukarı çık" düğmesi, aşağı kaydırınca saklanan başlık: `y()`, `progress()`,
  `direction()`.
- Arkadaki sayfanın kaymasını durdurması gereken modal, çekmece ya da menü: `lock()`.
- Kullanıcıyı bir listede ya da geri dönüşte kaldığı yere götürmek: `save()` / `restore()`.
- Geçerli başlığı vurgulayan içindekiler tablosu: `spy()`.
- Bir elementin içindeki kaydırma: elementin kendi scroll olayları; bu yönetici sayfayla ilgilidir.

## Nasıl çalışır

`x()`, `y()`, `direction()` (`"up"`, `"down"` ya da `"none"`) ve `progress()` (sayfada aşağı doğru 0 ile 1 arası)
sinyallerdir. Kaydırma ve yeniden boyutlandırma dinleyicileri bunlardan birini ilk okuduğunda eklenir; güncellemeler
animasyon karesi başına bir kez ile sınırlıdır.

`lock()` bir `release` fonksiyonu döndürür. Kilitler sayılır: her `release` çağrılana kadar sayfa kilitli kalır; yani
aynı anda iki pencere açık olabilir. İlk kilit kök elemente `overflow: hidden` koyar ve kaydırma çubuğu genişliği kadar
`padding-inline-end` ekler; böylece yerleşim kaymaz. `locked()` tepkiseldir.

`save(key?)` güncel konumu saklar (varsayılan anahtar: yol + sorgu). En yeni `keep` (50) kaydı `storageKey` altında
`sessionStorage`'da tutar (varsayılan `"m.scroll"`; `null` = yalnızca bellek). `restore(key?)` geri kaydırır ve bir şey
bulunup bulunmadığını döndürür.

`to(target, { smooth, offset })` bir elemente (id, `"#id"` ya da düğüm) ya da bir y sayısına kaydırır; sabit başlık için
`offset` piksel (varsayılan `config.offset`, 64) boşluk bırakır. Kullanıcı azaltılmış hareket tercih ediyorsa `smooth`
yok sayılır.

`spy(targets, { offset, root })` `{ active, stop }` döndürür: `active()`, üstü okuma çizgisini (sayfanın ya da `root`'un
üstünden `offset` aşağıda) geçmiş son bölümün kimliğidir; en alta gelince son bölüm kazanır. Sahibiyle ya da `stop()` ile
kaldırılır.

Olaylar: `scroll:lock` (`{ count }`), `scroll:unlock`, `scroll:restore` (`{ key, y }`), `scroll:spy` (`{ id }`).

## Örnek

```tsx
import { scroll } from "march/managers";

export function Docs() {
  const s = scroll();
  const spy = s.spy(["#intro", "#api", "#faq"]);
  return (
    <>
      <nav>
        <a href="#intro" aria-current={spy.active() === "intro" ? "true" : undefined}>Intro</a>
        <a href="#api" aria-current={spy.active() === "api" ? "true" : undefined}>API</a>
      </nav>
      <div style={{ width: `${s.progress() * 100}%`, height: "3px", background: "currentColor" }} />
      <button hidden={s.y() < 400} on:click={() => s.to(0, { smooth: true })}>Back to top</button>
    </>
  );
}
```

## Sık yapılan hatalar

- Kilitleyip pencere kapanınca `release` çağırmayı unutmak: sayfa donuk kalır. `onCleanup` içinde çağır.
- Yönetici kök elementi kilitlerken `body`'ye kendin `overflow: hidden` koymak.
- `spy`'ın henüz var olmayan id'leri bulmasını beklemek: yalnızca sayfada `id`'si olan elementler dikkate alınır.
