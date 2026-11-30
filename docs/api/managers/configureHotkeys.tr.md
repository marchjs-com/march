`configureHotkeys`, kısayol yöneticisinde tuş dizileri için zaman kuralını ayarlar. Yönetici (`hotkeys`), `mod+k` gibi
kısayolları ya da `g h` gibi dizileri ("önce g, sonra h") bağlamanızı, bunları kapsamlara ayırmanızı, duraklatmanızı
ve bir yardım ekranı için listelemenizi sağlar. Bir dizinin tuşları arasında süre sınırı gerekir; tek seçenek odur.

## Ne zaman kullanılır

- Diziler kitleniz için fazla aceleci ya da fazla yavaş geliyorsa `sequenceTimeout` değerini artırın ya da azaltın.
- Yalnız tek akor (`mod+s`) bağlıyorsanız burada yapılacak bir şey yok; doğrudan `hotkeys.bind()` çağırın.

## Nasıl çalışır

`configureHotkeys(config)` seçenekleri birleştirir ve çalışan yöneticiyi kapatır: `keydown` dinleyicisi kaldırılır,
tüm bağlamalar ve kapsamlar unutulur. `hotkeys`'in sonraki kullanımı yeni bir örnek kurar. `hotkeys` güncel örneğe
yönlendirir, yani içe aktardığınız nesne geçerli kalır. Bağlamalar gideceği için uygulama başlarken, ilk `bind()`'dan
önce yapılandırın.

Dizi sürerken `hotkeys.pending()` o ana kadar basılan tuşları verir ("G…" ipucu için). Sonraki tuş diziyi
sürdürmüyorsa yeni bir başlangıç sayılır. Hem `g` hem `g h` bağlıysa, `h` gelmezse süre dolunca `g` çalışır.

## Parametreler

- `config.sequenceTimeout` — bir dizinin iki tuşu arasında izin verilen milisaniye. Varsayılan `1000`. Dolunca
  yazılmış önek temizlenir (ya da kısa olan bağlama çalışır).

## Dönüş değeri

Yok (`void`).

## Örnek

```ts
import { configureHotkeys, hotkeys } from "march/managers";

// Give people 1.5 seconds between "g" and "h"
configureHotkeys({ sequenceTimeout: 1500 });

hotkeys.bind("g h", goHome, { description: "Go home", group: "Navigation" });
hotkeys.bind("mod+k", openSearch, { description: "Search" });
```

## Sık yapılan hatalar

- Bağlamalar varken yapılandırmak: eski örnekle birlikte silinirler.
- Çok uzun süre vermek: tek başına basılan `g`, sonraki tuşları o süre boyunca yutar.
