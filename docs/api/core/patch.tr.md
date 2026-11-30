`patch(node, partial)` bir store'un birkaç alanını birden değiştirir. `partial`'ı `node`'un içine **birleştirir** (iç içe
düz nesneler anahtar anahtar birleştirilir) ve bütün yazmaları tek bir `batch` içinde yapar; bu yüzden aboneler her
alandan sonra değil, son yazmadan sonra bir kez çalışır. `node`'u döndürür.

## Ne zaman kullanılır

- Sunucu yanıtını var olan bir store'a yüklerken: `patch(settings, response)`.
- Birlikte değişen birkaç alanı ara çizimler olmadan güncellerken (form sıfırlama, "ön ayarı uygula").
- Tek alan için: ata, `s.name = "x"`.
- Bir diziyi ya da nesnenin tamamını bilerek değiştirmek için: ata, `s.items = []`; `patch` de dizileri değiştirir, ama
  anahtar anahtar çalışır (aşağıya bak).

## Nasıl çalışır

`partial`'ın her anahtarı için `patch`, store'daki güncel değere bakar:

- yeni değer **ve** güncel değer düz, dizi olmayan nesnelerse bunları özyinelemeli birleştirir;
- değilse (sayı, metin, dizi, `Date`, `null`, henüz olmayan anahtar) yeni değeri **atar**, öncekinin yerine koyar.
  Diziler asla öğe öğe birleştirilmez, değiştirilir.

`partial`'da olmayan anahtarlara dokunulmaz; `patch` hiçbir şeyi silmez. Her atama store'un proxy'sinden geçtiği için
yalnızca değeri gerçekten değişen alanlar okuyucularını uyarır (eşit değerler atlanır) ve `subscribe` / `on`
dinleyicileri değişiklikleri tek toplu iş olarak alır. Güncel değerler izlemesiz okunur; bu yüzden `patch`'i bir
effect içinde çağırmak o effect'i store'a bağımlı yapmaz.

## Parametreler

- `target` (`T extends object`): bir store ya da onun iç düğümü (`cart.shipping`).
- `partial`: atanacak alanları taşıyan nesne. `Partial<T>` olarak tiplenir; yeni alan ekleyebilmen için fazladan anahtar
  da kabul edilir.

## Dönüş değeri

`target`, aynı düğüm; zincirlemek için.

## Örnek

```tsx
import { store, patch } from "march";

const profile = store({
  name: "Ada",
  prefs: { theme: "light", density: "cozy", tags: ["a", "b"] },
});

// only prefs.theme changes: density stays "cozy"; tags is replaced as a whole
patch(profile, { prefs: { theme: "dark", tags: ["c"] } });

// a nested node works too
patch(profile.prefs, { density: "compact" });

// subscribers see one batched change
profile.prefs.theme;   // "dark"
```

## Sık yapılan hatalar

- `patch(s, { items: [x] })`'in diziye ekleme yapacağını sanmak: diziyi değiştirir. `s.items.push(x)` kullan.
- Bir anahtarı `patch(s, { old: undefined })` ile silmeye çalışmak: değeri `undefined` yapar, anahtar kalır.
  `delete s.old` kullan.
- Başka yerden bir store'u `partial` verip ikisinin bağlanacağını ummak: değerler kopyalanır, bağlantı kurulmaz.
