`loadsActive()`, şu an kaç yüklemenin sürdüğünü döndürür. March'ın yükleme akışında duyurulan her yüklemeyi sayar
(sayfa ve `lazy()` parçaları, `march/net` istekleri, `march/ai`, `trackLoad`, `beginLoad`); yalnızca `background`
işaretlilerini (sürüm yoklaması, boşta önceden getirme gibi) saymaz, çünkü kullanıcı onları beklemez.

## Ne zaman kullanılır

- Bir `onLoad` dinleyicisinde ya da olay işleyicisinde "uygulama boşta mı?" sorusu için (bir testte ekran görüntüsünden
  önce, yükleme ekranını kapatmadan önce): **loadsActive**.
- Sayı her değiştiğinde tepki vermek için: **onLoad**; her olay aynı sayıyı `active` olarak taşır.

## Nasıl çalışır

Düz bir sayaç döndürür: `beginLoad` arka plan olmayan yüklemede artırır, eşleşen `end` çağrısı azaltır. **Sinyal
değildir**: türetilmiş değerde ya da JSX ifadesinde okumak, sayı değişince güncellenmez. Arayüz takip edecekse bir
`onLoad` dinleyicisinden sinyale kopyala.

## Dönüş değeri

`0` ya da daha büyük bir sayı.

## Örnek

```ts
import { loadsActive, onLoad } from "march/lazy";

// resolve when the app has nothing left to load (useful in end-to-end tests)
export function whenSettled(): Promise<void> {
  if (loadsActive() === 0) return Promise.resolve();
  return new Promise((resolve) => {
    const off = onLoad((e) => {
      if (e.type === "end" && e.active === 0) { off(); resolve(); }
    });
  });
}
```

## Sık yapılan hatalar

- JSX'te ya da türetilmiş değerde kullanıp güncelleme beklemek: reaktif değildir. Sinyale yazan bir `onLoad` dinleyicisi
  kullan.
- Arka plan yüklemelerinin sayıda olmasını beklemek: bilerek hariç tutulurlar.
