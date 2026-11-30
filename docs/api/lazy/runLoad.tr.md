`runLoad(fn, info)`, March'ın bir rotayı ya da `lazy()` parçasını yüklemek için kendisinin kullandığı fonksiyondur.
İçe aktarmanın bütün parçalarını önceden yükler, ayarlıysa deneme gecikmesini uygular, yükleyiciyi çalıştırır (içe
aktarılmışsa `march/net` olan yük çalıştırıcısı üzerinden) ve tüm süreci başından sonuna `onLoad`'a duyurur. Kendi
yönlendiricisini ya da tembel yükleme bileşenini yazanlar için dışa aktarılmıştır; uygulama kodunda `lazy()` ya da
yönlendiriciyi kullan.

## Ne zaman kullanılır

- `lazy()` gibi davranması gereken özel bir yükleyici bileşen yazıyorsun (yeniden deneme, istek günlüğü, yükleme
  olayları): **runLoad**.
- Sıradan her tembel bileşen: **lazy**. Her rota: yönlendirici.
- Kod parçası olmayan yükleme: **trackLoad** ya da **beginLoad**.

## Nasıl çalışır

1. `preloadChunks(loaderKey(fn))` içe aktarmanın her parçasını paralel kuyruğa alır (manifesto yoksa bir şey yapmaz).
2. Olaylarda bildirilen anahtar `info.key`, yoksa yükleyicinin derleyici anahtarı, yoksa `""`'dır.
3. `setLoadDelay` bir gecikme koyduysa önce o kadar beklenir.
4. `fn`, `setLoadRunner` ile kurulan çalıştırıcı üzerinden (yeniden deneme ve öncelikle), çalıştırıcı yoksa doğrudan çalışır.
5. Dönen promise `trackLoad({ kind: info.kind, key })` ile sarılır; dinleyiciler `"start"` ve `"end"` görür.

## Parametreler

- `fn` — yükleyici, genellikle `() => import("./X.tsx")`.
- `info` — `{ kind: "route" | "part", key: string }`. `kind`, `march/net`'teki öncelik sınıfını belirler (rotalar
  parçalardan önce); `key`, derleyici anahtarını kullanmak için `""` olabilir.

## Dönüş değeri

`fn`'in çözdüğü değerin promise'i; yükleme başarısız olursa (çalıştırıcının yeniden denemelerinden sonra) reddedilir.

## Örnek

```ts
import { runLoad } from "march/lazy";

// load a settings dialog's code as a "part"; it is announced to onLoad and goes through march/net
export function openSettings() {
  return runLoad(() => import("./SettingsDialog.tsx"), { kind: "part", key: "settings-dialog" });
}
```

## Sık yapılan hatalar

- `lazy()` ya da yönlendirici yükleyicilerini tekrar sarmak: onlar zaten `runLoad`'dan geçer; yüklemeler ikilenir.
- İçe aktarma olmayan bir fonksiyon verip önceden yükleme beklemek: yalnızca derleyicinin etiketlediği yükleyicilerin
  anahtarı vardır.
