`defineDriver(name, spec)` hareket motoruna yeni türde bir şeyi animasyonlamayı öğretir. Motorun kendisi yalnızca sayıları
zaman içinde örneklemeyi bilir; **sürücü (driver)** hedefi okuyan ve yazan küçük bir bağdaştırıcıdır: bir öğeye CSS yazmak,
düz bir nesneyi doldurmak, bir canvas çizmek. Kendi hedef türünüz (Three.js nesnesi, Web Audio parametresi, SVG yardımcısı) için
bir sürücü kaydedin; motorun tüm özellikleri onun üzerinde çalışır: easing, timeline, stagger, küresel hız, "hepsini durdur",
azaltılmış hareket.

## Ne zaman kullanılır

- Kendi nesne türünüz var ve özelliklerini `timeline().add(target, { prop: [from, to] })` ile animasyonlamak istiyorsunuz:
  **defineDriver**.
- Belirli bir hedef türünü kendiniz üretiyorsanız ve ona sürücüsünü doğrudan verebiliyorsanız: sürücüyü `[DRIVER]` altına koyun.
- Düz nesneler, diziler, öğeler, canvas, WebGL, CSS değişkenleri: zaten yerleşik; sürücü gerekmez.

## Nasıl çalışır

`defineDriver` `{ name, ...spec }` oluşturur, özel listenin başına ekler ve döndürür. Motor bir etkiyi oynatırken önce özel
sürücülere sorar, **en son kaydedilen önce**; sonra yerleşik DOM ve nesne sürücülerine. `supports(target)` true döndüren ilk
sürücü o hedef için kullanılır.

`spec` üyeleri:

- `supports(target)` (zorunlu): bu hedef sizin mi?
- `apply(target, track)` (zorunlu): örneklenen bir değeri yaz. `track.prop` özellik adıdır, `track.out` sayıları tutar
  (`track.scalar` tek sayı için true), `track.text()` metin değerini biçimler.
- `read(target, prop)`: geçerli değer; örtük başlangıç ya da bitiş anahtar karesi için kullanılır.
- `restore(target, prop)`: animasyondan önce orada olanı geri koy (`fill: "none"`).
- `flush(target)`: o karenin tüm `apply` çağrılarından sonra kare başına bir kez çağrılır (sahneyi çiz, uniform'ları yükle).
- `native(target, frames, timing)`: hedef için duraklatılmış bir WAAPI animasyonu başlat ya da JavaScript yolunu kullanmak için
  `null` döndür.
- `element(target)`: hedefin üzerinde çalışılıp çalışılmayacağını belirleyen görünürlüğe sahip DOM öğesi (ekran dışındayken
  örnekleme yapılmaz). Yoksa `null` döndürün.
- `begin(target, props)` / `end(target, props)`: bu özelliklerin animasyonu başlar ya da biter (`will-change` benzeri ipuçları için).

## Örnek

```ts
import { defineDriver, timeline } from "march/motion";

class Light { intensity = 0; position = [0, 0, 0]; }

// Teach the engine about Light: numbers and arrays are written in place
defineDriver<Light>("light", {
  supports: (t) => t instanceof Light,
  apply(light, track) {
    if (track.scalar) (light as any)[track.prop] = track.out[0];
    else for (let i = 0; i < track.n; i++) (light as any)[track.prop][i] = track.out[i];
  },
  read: (light, prop) => (light as any)[prop],
});

const lamp = new Light();
// Everything the engine offers now works on a Light
timeline().add(lamp, { intensity: [0, 1], position: [[0, 0, 0], [0, 5, 0]] }, { duration: 600, easing: "spring" }).play();
```

## Sık yapılan hatalar

- Çok fazla şeyle eşleşen bir `supports` (`() => true`): öğeler dahil tüm hedefleri ele geçirir.
- `apply` içinde bellek ayırmak; her özellik için her karede çalışır. Var olan dizilere yazın.
- Birkaç alan değiştikten sonra yeniden çizilmesi gereken hedefler için `flush`'ı unutmak.
- Sürücüyü her bileşen render'ında kaydetmek; modül düzeyinde bir kez kaydedin.
