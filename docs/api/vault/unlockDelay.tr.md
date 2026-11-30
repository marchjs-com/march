`unlockDelay(fails)`, art arda kaç yanlış parola denendiğine göre kasanın bir sonraki kilit açma denemesinden önce ne
kadar bekleteceğini söyler. Tahmin yürütmeyi yavaşlatan kuraldır: kasa başarısızlık sayısını diskte tutar ve süre
dolana dek yeni denemeyi reddeder.

## Ne zaman kullanılır

Kasa bunu kendiliğinden uygular; kasayı korumak için siz çağırmazsınız. Kuralı kendi arayüzünüzde anlatmak ("3
yanlıştan sonra 1 sn, sonra 2 sn, 4 sn …") ya da testlerde çağırın. Kalan süreyi canlı görmek için `vault.waitMs()`
kullanın.

## Nasıl çalışır

Sonuç milisaniyedir: 3'ten az başarısızlıkta `0`, sonra `1000 * 2 ** (fails - 3)`, en çok 300 000 (5 dakika). Yani 3
başarısızlık 1 sn, 4 başarısızlık 2 sn, 5 başarısızlık 4 sn bekletir; 12 başarısızlıktan sonra 5 dakikadır. Doğru
parolayla açılış sayacı sıfırlar.

## Parametre ve sonuç

- `fails` — art arda yanlış deneme sayısı.
- Beklemeyi ms olarak döndürür.

## Örnek

```ts
import { createVault, unlockDelay } from "march/vault";

const vault = createVault();

// A hint under the unlock form.
export const policy = [3, 4, 5, 8, 12].map((n) => `${n} wrong tries: ${unlockDelay(n) / 1000} s`);
// ["3 wrong tries: 1 s", "4 wrong tries: 2 s", "5 wrong tries: 4 s", "8 wrong tries: 32 s", "12 wrong tries: 300 s"]

// The live countdown for the user is vault.waitMs(): read it inside JSX, `{Math.ceil(vault.waitMs() / 1000)} s`.
```

## Sık yapılan hatalar

- Beklemeyi kendiniz uygulamak için kullanmak: denetim `unlock`'un içindedir ve `VaultError` `"wait"` fırlatır.
- Sayfayı yenilemenin beklemeyi sıfırladığını sanmak: sayaç ve süre diskte durur.
