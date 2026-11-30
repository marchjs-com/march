`motion`, March animasyon motorunun kontrol paneli. Uygulamadaki her animasyonun davranışını tek seferde değiştirdiğin tek
bir nesne: yarı hızda oynat, her şeyi durdur, "azaltılmış hareket"i zorla aç ya da kapat, varsayılan süre ve yumuşatmayı
değiştir, ya da tüm uygulamaya daha sakin ya da daha capcanlı bir "karakter" ver. JS animasyonlarını (`animate`,
zaman çizelgeleri, yaylar), canvas ve WebGL sahnelerini ve düz CSS animasyon ve geçişlerini aynı şekilde etkiler; ayarları
tarayıcıda saklar, böylece kullanıcının seçimi yeniden yüklemeden sonra da kalır.

Bir ayarlar ekranı ("Animasyonları azalt", hız kaydırıcısı), bir hata ayıklama aracı (bir geçişi incelemek için yavaş çekim)
kurmak ya da bir temadan marka genelinde bir his uygulamak için kullanırsın.

## Ne zaman kullanılır

- Kullanıcı için "Animasyonları durdur" düğmesi ya da hız kontrolü: **motion**.
- Geliştirirken bir geçişe bakmak için her şeyi yavaşlatmak: `motion.config({ slowMo: 0.1 })`.
- Tek bir animasyonu yavaşlatmak ya da hızlandırmak: bu değil, o `animate()`'in seçenekleri (`duration`, `easing`).
- Kendi anahtar karelerini, yumuşatmalarını, hazır ayarlarını ya da karakterlerini eklemek: **defineMotion**.
- Kendi kodunda kullanıcının azaltılmış hareket isteyip istemediğini okumak: `motion.reduced()`.

## Nasıl çalışır

Motor tek bir ayar nesnesi ve tek bir "durduruldu" bayrağı tutar. Her animasyon bunları okur: JS animasyonları zamanlarını
`speed` ve `slowMo` ile çarpılan ve durdurulunca duran ortak saatle ölçer; yerel (Web Animations) animasyonların oynatma hızı
aynı çarpana ayarlanır ve onunla durdurulur; CSS denetimi stil dosyası animasyon ve geçişlerine de ulaşır. Bir ayarı
değiştirdiğinde çalışan animasyonlar hemen uyar.

Ayarlar şunlardır (başlangıç değerleri için **MOTION_DEFAULTS**'a bak):

- `speed` - genel hız çarpanı, 0.01 ile 20. `0.5` yarı hız demektir.
- `reduce` - `"system"` işletim sisteminin `prefers-reduced-motion` tercihini izler; `"reduce"` azaltılmış hareketi zorla
  açar; `"full"` zorla kapatır. Azaltılmış hareket açıkken `animate()` doğrudan bitiş durumuna atlar (`essential`
  işaretli animasyonlar çalışmaya devam eder).
- `duration` - kendi süresini vermeyen animasyonlar için ms cinsinden varsayılan süre (0 ile 60000).
- `easing` - varsayılan yumuşatma adı, belirteç ya da CSS yumuşatması.
- `slowMo` - hata ayıklama için yavaşlatma, 0.01 ile 1; `0.1` on kat yavaş çalışır. `speed` ile çarpılır.
- `character` - `"default"`, `"calm"` (süreler x1,35, `"in-out"` yumuşatma), `"lively"` (süreler x0,85, yaylı yumuşatma) ya
  da `defineMotion({ characters })` ile eklenen. Karakterin yumuşatması yalnızca `easing` hâlâ varsayılandayken geçerlidir.

Duraklatma ayarlardan ayrıdır: kaydedilmez, yeniden yüklemede yeniden oynamaya başlar.

Aralık dışı değerler sınırlanır; yanlış tipteki değer yok sayılır ve mevcut değer korunur.

## Üyeler

- `motion.config(patch?, options?)` - argümansız geçerli ayarları döndürür; kısmi bir nesneyle ayarları değiştirir, kaydeder
  (`{ persist: false }` değilse) ve yeni ayarları döndürür.
- `motion.settings()` - ayarların tepkisel okunuşu: işaretlemede, bir etkide ya da türetilmiş değerde kullan.
- `motion.reset()` - varsayılanlara döner ve kayıtlı kayıt silinir.
- `motion.paused()` / `motion.reduced()` - tepkisel boolean'lar.
- `motion.pauseAll()`, `motion.resumeAll()`, `motion.togglePause()` (yeni durdurulma durumunu döndürür).
- `motion.now.paused()` / `motion.now.reduced()` - aynı değerler, tepkisel izleme olmadan; kare döngüsü gibi sıcak kod için.

## Örnek

```tsx
import { motion } from "march/motion";

function MotionSettings() {
  return <section>
    <label>
      Speed
      <input type="range" min="0.25" max="2" step="0.25" value={motion.settings().speed}
        on:input={(e) => motion.config({ speed: Number((e.currentTarget as HTMLInputElement).value) })} />
    </label>
    <label>
      <input type="checkbox" checked={motion.reduced()}
        on:change={(e) => motion.config({ reduce: (e.currentTarget as HTMLInputElement).checked ? "reduce" : "system" })} />
      Reduce animations
    </label>
    <button on:click={() => motion.togglePause()}>{motion.paused() ? "Play" : "Pause"} animations</button>
    <button on:click={() => motion.config({ character: "calm" }, { persist: false })}>Try calm feel</button>
  </section>;
}
```

## Sık yapılan hatalar

- Duraklatmanın kaydedildiğini sanmak: kaydedilmez; yalnızca ayar nesnesi saklanır.
- Demolar güzel görünsün diye `reduce`'u genel olarak `"full"` yapmak: sisteminden daha az hareket isteyen kullanıcıları
  geçersiz kılar. Kullanıcı seçmedikçe `"system"` kalsın.
- İşaretlemede okumak için `motion.config()` çağırıp güncelleme beklemek: tepkisel okuma olan `motion.settings()` kullan.
- Durdurmak için `speed: 0` vermek: 0.01'e sınırlanır; `pauseAll()` kullan.
