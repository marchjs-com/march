`setLoadRunner(runner)`, rotaların ve `lazy()` parçalarının yükleyicilerini gerçekte kimin çalıştıracağını belirler.
Varsayılan olarak `runLoad` yükleyiciyi doğrudan çağırır. `march/net` içe aktarılınca kendini çalıştırıcı olarak kurar;
böylece parça yüklemeleri diğer isteklerle aynı şekilde öncelik (rotalar parçalardan önce), otomatik yeniden deneme ve
istek günlüğünde kayıt alır. Yüklemeleri kendi politikana sarmak için çalıştırıcıyı değiştir; doğrudan çağrıya dönmek
için `null` ver.

## Ne zaman kullanılır

- Parça yüklemelerini kendi kuyruğundan, kısıcından ya da günlükçünden geçirmek (örneğin bir ağ simülatörü):
  **setLoadRunner**.
- Yüklemeler için farklı bir `Net` örneği kullanmak: `march/net`'ten `routeLoads(net)`; bunu senin yerine çağırır.
- Sıradan uygulamalar: yapılacak bir şey yok; `march/net`'i içe aktarmak yeter.

## Parametreler

- `r` — `<T>(fn: () => Promise<T>, info: { kind: "route" | "part"; key: string }) => Promise<T>` ya da `null`.
  Yükleyiciyi ve neyi yüklediğini alır; yükleyicinin promise'ini döndürmelidir (çağrıyı geciktirebilir ya da
  yeniden deneyebilir). `info.key` manifesto anahtarıdır, bilinmiyorsa `""`.

## Dönüş değeri

Yok. Çalıştırıcı geneldir ve sonraki tüm `runLoad` çağrılarında kullanılır; `onLoad` duyuruları yine onun çevresinde olur.

## Örnek

```ts
import { setLoadRunner } from "march/lazy";

// log how long each chunk takes, then run it as usual
setLoadRunner(async (fn, info) => {
  const t0 = performance.now();
  try {
    return await fn();
  } finally {
    console.log(`${info.kind} ${info.key}: ${Math.round(performance.now() - t0)} ms`);
  }
});
```

## Sık yapılan hatalar

- Yükleyicinin promise'ini döndürmemek (ya da beklememek): `lazy()` ve yönlendirici modülü hiç görmez.
- Çalıştırıcıyı değiştirip `march/net` yeniden denemelerinin ve önceliklerinin bittiğine şaşırmak; onlar o çalıştırıcıydı.
