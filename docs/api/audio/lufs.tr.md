`lufs(power)`, bir güç değerini algılanan yüksekliğin birimi olan LUFS'a çevirir. Buradaki "güç", K ağırlıklandırılmış
örneklerin ortalama karesinin kanallar üzerinden toplamıdır (bkz. `kWeighting`). Her ses yüksekliği okumasının son
adımıdır ve örnekleri kendin ölçüyorsan çağıracağın işlevdir. Uygulama kodunda genelde `loudness(source)`'u okursun,
buna ihtiyacın olmaz.

## Ne zaman kullanılır

- Bir örnek bloğunu kendin K ağırlıklandırdıysan (çevrimdışı dosya, worklet) ve sayıyı LUFS olarak istiyorsan.
- Kendi ortalama güçlerini (özel geçitleme, özel pencere) LUFS'a çeviriyorsan.
- Bir kaynağın canlı okumaları gerekiyorsa: `loudness` kullan.

## Nasıl çalışır

BS.1770 formülünü uygular: `-0.691 + 10 * log10(power)`. `-0.691` kayması, 997 Hz tam ölçekli referansın doğru çıkmasını
sağlar. Sonuç `LUFS_FLOOR`'un (-70) altına inmez; `power` 0 (ya da daha küçük, NaN) ise eksi sonsuz yerine `LUFS_FLOOR`
döner, yani değeri her zaman çizebilirsin. Kanalların ortalama karelerinin **toplamını** ver (stereoda sol + sağ),
ortalamasını değil.

## Parametreler

- `power` — K ağırlıklandırmadan sonra kanalların ortalama karelerinin toplamı (negatif olmayan sayı).

## Dönüş değeri

LUFS cinsinden ses yüksekliği: -70 ile küçük bir pozitif sayı arası. İki kanalda da tam ölçekli 1 kHz sinüs yaklaşık 0 okunur.

## Örnek

```ts
import { lufs } from "march/audio";

lufs(0.5);    // about -3.7
lufs(0);      // -70 (the floor, not -Infinity)

// stereo: add the two channels' K-weighted mean squares
const left = 0.02, right = 0.018;
const level = lufs(left + right);
```

## Sık yapılan hatalar

- Kanalların toplamı yerine ortalamasını vermek: eşit kanallarda sonuç yaklaşık 3 LU sessiz çıkar.
- Genlik ya da desibel vermek: kare (güç) türünden bir nicelik bekler.
- Önce `kWeighting` uygulamayı atlamak: sayı düz RMS gücü olur, LUFS değil.
