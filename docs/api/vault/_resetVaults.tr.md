`_resetVaults()`, `createVault`'un şimdiye kadar verdiği kasa nesnelerini unutmasını sağlar. Sonraki
`createVault({ name })` yeni bir kasa nesnesi kurar. Bir test yardımcısıdır: alt çizgi, uygulama API'sinin parçası
olmadığını söyler.

## Ne zaman kullanılır

- Testlerde, durumlar arasında: bir testin açık kasası (ve otomatik kilit zamanlayıcısı ile sekme kanalı) sonrakine
  sızmasın. Veriyi bellekte de tutan `createVault({ memory: true })` ile birlikte kullanın.
- Uygulama kodunda asla. Kasanın verisini silmek için `vault.reset()`, kilitlemek için `vault.lock()`.

## Nasıl çalışır

`createVault` kasaları ada göre bir tabloda tutar; aynı adla iki çağrı aynı nesneyi döndürür. `_resetVaults` yalnızca
bu tabloyu boşaltır. Hiçbir şeyi kilitlemez, kapatmaz, silmez: eski kasa nesnesi çalışmaya devam eder ve diskteki veri
olduğu gibi kalır. Aynı adla yeni `createVault` aynı saklı veriyi yeniden açar, ama anahtarlar başka sekmeden gelmedikçe
kilitli başlar.

## Örnek

```ts
import { afterEach, test, expect } from "vitest";
import { createVault, _resetVaults } from "march/vault";

afterEach(() => _resetVaults());

test("a new vault starts as new", () => {
  const vault = createVault({ name: "t", memory: true, iterations: 1000 });
  expect(vault.state()).toBe("loading"); // becomes "new" after the first read of the store
});
```

## Sık yapılan hatalar

- Üretimde oturum kapatmak için çağırmak: anahtarlar eski nesnede yaşamaya devam eder; `vault.lock()` kullanın.
- Veriyi sileceğini sanmak: onu `vault.reset()` yapar.
