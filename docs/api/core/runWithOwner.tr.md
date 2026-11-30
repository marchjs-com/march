`runWithOwner(owner, fn)`, `fn`'i `owner`'ın yakalandığı bileşenin (ya da effect'in, `<If>` dalının) içindeymiş gibi
çalıştırır. Bir `await`'ten sonra, zamanlayıcıda, olay geri çağrısında, yani March'ın kime ait olduğunu unuttuğu
*sonraki* anlarda çalışan kod için vardır. Sahip olmadan `onCleanup` yok sayılır, `useContext` yalnızca varsayılan değerleri
verir ve yarattığın bileşenler hiç atılmaz.

## Ne zaman kullanılır

- Kendi `await`'inden sonra düz bir fonksiyonda: `await`'ten önce `const owner = getOwner()` ile yakala, gerisini
  `runWithOwner(owner, …)` içinde çalıştır.
- Bir bileşen çizen ya da `onCleanup` kaydeden zamanlayıcı, `postMessage` ya da WebSocket geri çağrısı.
- `async` / `await` ile yazılmış bir bileşenin içinde: derleyici her `await`'ten sonra sahibi zaten geri koyar
  (`await x`'i senin için yeniden yazar); orada `runWithOwner`'a gerek yoktur.
- Güncel bileşenden bağımsız bir şey için `createRoot` kullan.

## Nasıl çalışır

March bir değişkende "güncel sahip" tutar. Sahipler bir ağaç oluşturur: her bileşenin, effect'in, `<If>` dalının ve
`<For>` satırının bir sahibi vardır; sahip temizlikleri, alt sahipleri ve sağlanan bağlamı kaydeder. `getOwner()`
güncel olanı verir. `runWithOwner(owner, fn)`, `owner`'ı güncel yapar, `fn`'i çalıştırır ve öncekini geri koyar
(`fn` hata fırlatsa da). `fn` içindeki okumalar **izlenmez** (dinleyici de temizlenir); yani abone olmak için değil,
bir şey yaratmak içindir. Hiçbir şeyi yeniden çalıştırmaz: tek seferlik bir çağrıdır ve `fn`'in döndürdüğünü verir.
Bir sahibi yakalamak onu hayatta tutmaz: kullandığın anda atılmışsa yarattığın şey onunla temizlenemez.

## Parametreler

- `owner` (`Owner | null`): `getOwner()`'dan gelen sahip. `null`, `fn`'i sahipsiz çalıştırır.
- `fn` (`() => T`): çalıştırılacak kod.

## Dönüş değeri

`T`: `fn`'in dönüş değeri.

## Örnek

```tsx
import { getOwner, runWithOwner, onCleanup, useContext } from "march";
import { ThemeCtx } from "./theme";

function Ticker() {
  const owner = getOwner();           // capture while the component is being created
  const host = document.createElement("div");

  const timer = setInterval(() => {
    // later: no owner here, so give it back
    runWithOwner(owner, () => {
      const theme = useContext(ThemeCtx);    // finds the provider above Ticker
      host.textContent = `tick (${theme})`;
      onCleanup(() => console.log("tick cleaned"));
    });
  }, 1000);
  onCleanup(() => clearInterval(timer));
  return host;
}
```

## Sık yapılan hatalar

- `getOwner()`'ı `await`'ten sonra çağırmak: o zamana kadar sahip gitmiştir. Önce yakala.
- İçerideki işin reaktif olmasını beklemek: izlenmez; sinyalleri izlemesi gerekiyorsa içeride `effect` kullan.
- Yakalanmış sahibi bileşeni kaldırıldıktan çok sonra kullanmak: kaydettiğin temizlik o sahip yeniden atılana kadar
  çalışmaz ve bu hiç olmayabilir.
