`onCommandRun(fn)`, komut yöneticisine bir geçmiş kancası ekler: `fn`, başarıyla biten her komut çalıştırmasından sonra
çağrılır. Geri al/yinele, etkinlik akışı ya da denetim kaydı kurmanın, her komuta tek tek dokunmadan, tek yeridir.

## Ne zaman kullanılır

- Kullanıcının komutlarla yaptığını kaydetmek istiyorsan: "Belge kaydedildi", denetim izi, analitik olayı.
- Bir çalıştırmanın sonucunu geri alma yığınına beslemen gerekiyorsa.
- Tek bir komut için `await cmd.run()` yapıp sonucunu kullan. Başlama, hata ve iptal dahil tüm ham olaylar için
  `onManager("command:*", fn)` dinle.

## Parametreler

`fn(run)` bir `CommandRun` alır:

- `id`: komut kimliği (`"doc.save"`);
- `title`: o andaki başlığı (başlık fonksiyonsa çevrilmiş hali);
- `args`: `run()`'ın çağrıldığı argümanlar;
- `result`: komutun `run`'ının döndürdüğü değer (beklenmiş);
- `at`: bittiği andaki `Date.now()`.

## Dönüş değeri

Kancayı kaldıran `off()`. Bir bileşen ya da etki içinde kanca, sahibiyle birlikte de kaldırılır.

## Nasıl çalışır

Bir komutun `run`'ı çözülüp iptal edilmemişse kayıtlı her kanca kayıt sırasıyla çağrılır, ardından `command:done` olayı
yayınlanır. Atlanan (yetkisiz, `when` yanlış, meşgulken yok sayılan), iptal edilen ya da hata atan çalıştırmalar kancaya
ulaşmaz. Kancalar eşzamanlı çağrılan sıradan fonksiyonlardır; hızlı olmalı ve hata atmamalıdır: hata atan bir kanca o
komutun `run()` çağrısını aynı hatayla reddettirir.

## Örnek

```ts
import { onCommandRun, command } from "march/managers";

const trail: string[] = [];

// Keep a human-readable activity trail of everything run through commands.
const off = onCommandRun((r) => {
  trail.push(`${new Date(r.at).toLocaleTimeString()} ${r.title}`);
});

command({ id: "doc.save", title: "Save", run: async () => "saved" });
// ... after commands.run("doc.save") finishes, trail has one more line

off();
```

## Sık yapılan hatalar

- Başarısız ya da iptal edilen çalıştırmaları beklemek: bunlar için `command:error` / `command:cancel` olaylarını kullan.
- `fn` içinde asenkron iş yapıp `run()` çözülmeden bitmesine güvenmek: beklenmez.
- Bileşen dışında kanca kurup `off`'u unutmak: uygulama ömrü boyunca kalır.
