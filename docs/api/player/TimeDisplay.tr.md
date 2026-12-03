`TimeDisplay`, bir oynatıcının saatidir: "1:23 / 4:05", kalan süre ("-2:42"), yalnız geçen süre ya da ikisi. Dokunuş kipler arasında gezdirir (`toggle={false}` düz metin çizer); uzunluk bir saate ulaşınca saat görünür; rakamlar tablo biçimlidir, hiç titremez. Canlı yayında bunun yerine CANLI rozeti gösterilir.

## Ne zaman kullanılır

- Herhangi bir oynatıcıda bir `Seekbar`'ın yanında.
- Bir kayıt ya da geri sayım için tek başına saat; `time` ve `duration` ile.
- Başka bir saat metni için: `clockText()` kendi etiketleriniz için aynı biçimi verir.

## Nasıl çalışır

Bir `player` (`march/av`'dan) ya da `time` ve `duration` (saniye; düz değer ya da erişimci) okur. `mode`, `"total"` ("1:23 / 4:05"), `"elapsed"`, `"remaining"` ya da `"both"`dur; `toggle` ile dokunuş ya da Enter bunlar arasında döner. Metin `clockText()` ile yapılır; süre bir saate ulaşınca iki parçanın da aynı biçimde olması için saat zorlanır. Ekran okuyucular için, zamanın söylenen biçimiyle bir sayaç rolüdür. Canlı yayın (`player.live()` ya da `live`) saati bir CANLI rozetiyle değiştirir.

## Prop'lar

- `player`: Okunacak oynatıcı (march/av). Yoksa `time` / `duration` / `live` kullanılır.
- `time`: Güncel zaman, saniye (oynatıcı yokken).
- `duration`: Süre, saniye (oynatıcı yokken).
- `live`: Canlı yayın: saat yerine CANLI rozeti (oynatıcı yokken).
- `mode`: "total" (varsayılan, "1:23 / 4:05"), "elapsed", "remaining" ("−2:42") ya da "both" ("1:23 · −2:42"); `bind:mode`.
- `onModeChange`: Dokunuştan sonra yeni kiple çağrılır.
- `toggle`: Dokunuş kipi değiştirir (varsayılan true): false düz metin çizer.
- `modes`: Dokunuşun sırayla geçtiği kipler (varsayılan total → remaining → elapsed).
- `format`: Kendi saat metniniz: `(saniye, { hours, remaining }) => metin`.
- `hours`: Saati hep göster ("0:01:23"); varsayılan yalnız süre bir saati bulunca.
- `separator`: Geçen ile toplam arasındaki ayraç (varsayılan " / ").
- `liveBadge`: Canlı rozeti: true (varsayılan), false ya da kendi düğümünüz.
- `size`: sm, md (varsayılan) ya da lg.
- `motion`: Kip değişimi rakamları kaydırarak getirir; false (ya da azaltılmış hareket) anında değiştirir.
- `labels`: Kendi metinleriniz: `elapsed`, `remaining`, `live`, `toggle` (ipucu).
- `class`: Köke eklenen sınıflar.

## Örnek

```tsx
import { TimeDisplay } from "march/player";

export const Clock = (p: { player: any }) => <TimeDisplay player={p.player} />;

// without a player: a fixed mode
let $t = 83;
export const Left = () => <TimeDisplay time={() => $t} duration={245} mode="remaining" toggle={false} />;
```

## Sık yapılan hatalar

- Milisaniye vermek: zamanlar saniyedir.
- `toggle` olmadan düğme gibi kullanmak: `toggle={false}` ile yalnız metindir ve odaklanamaz.
