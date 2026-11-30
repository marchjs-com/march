`perf()`, performans yöneticisinin örneğini döndürür. Tarayıcıya bakıp sayfanın ne kadar hızlı ve akıcı olduğunu izler ve
cevapları tepkisel değerler olarak verir: Core Web Vitals (LCP, CLS, INP) ile FCP ve TTFB, her biri bir derecelendirmeyle;
kullanıcı zamanlaması işaretleri ve ölçümleri; fonksiyonlar için bir kronometre (`time`); ana iş parçacığını bloke eden uzun
görevlerin sayısı. Her şey tarayıcının kendi `PerformanceObserver`'ından gelir; March yalnızca sarmalar.

## Ne zaman kullanılır

- Gerçek kullanıcı hızını göstermek ya da raporlamak: `onReport` ile vital'leri analitiğe gönder.
- Bir akışın ne kadar sürdüğünü ölçmek: `mark` / `measure` ya da bir fonksiyonun etrafında `time("load users", () => ...)`.
- Takılmaları bulmak: `longTasks()`.
- Elindeki bir sayıyı derecelendirmek: `rateVital`.

## Nasıl çalışır

Gözlemciler örnek ilk oluşturulduğunda başlar ve tamponlu kayıtları kullanır; bu yüzden ilk `perf()` çağrısından önce olan
değerler (LCP, FCP, yerleşim kaymaları) de görülür. Bir kayıt türünü desteklemeyen tarayıcılar onu hiç bildirmez;
`supported()` bu tarayıcının neyi ölçebildiğini listeler.

- LCP son en büyük boyama adayıdır; CLS yerleşim kaymalarının en büyük "oturum penceresi"dir (aralarında 1 sn'den az olan
  kaymalar, pencere en çok 5 sn, kullanıcı girdisinden hemen sonraki kaymalar sayılmaz); INP o ana kadar görülen en yavaş
  etkileşimdir (40 ms üstü olaylar izlenir); TTFB gezinme kaydından gelir.
- `vital(name)` tepkiseldir ve ölçülene kadar `undefined`'dır. Her `Vital` `{ name, value, rating }`'tir; değerler
  yuvarlanır (CLS 3 ondalık).
- `mark(name)` tarayıcı zaman çizelgesine `prefix + name` adıyla bir işaret yazar (önek varsayılan `"m:"`).
  `measure(name, from?, to?)` `from` işaretinden (varsayılan: gezinme başlangıcı) `to` işaretine (varsayılan: şimdi) süreyi
  kaydeder, `measures()`'a ekler ve milisaniyeyi döndürür.
- `time(name, fn)` `fn`'i çalıştırır, süresini kaydeder (asenkron fonksiyonlar için de; hata atınca ya da reddedilince
  `ok: false`) ve `fn`'in sonucunu olduğu gibi döndürür.
- `measures()` en yeni `keep` (50) kaydı tutar, en yeni başta. `longTasks()` 50 ms üstü görevleri sayar.
- `onReport(fn)` her vital güncellemesinde ve her ölçümde çağrılır; ayrıca o ana kadar bilinen vital'lerle hemen çağrılır.
  `off` döndürür.

## Örnek

```ts
import { perf, onManager } from "march/managers";

const p = perf();

// Send vitals and measures to the server (also the ones captured before this line).
p.onReport((m) => navigator.sendBeacon("/rum", JSON.stringify(m)));

async function openInbox() {
  const users = await p.time("load users", () => fetch("/api/users").then((r) => r.json()));
  p.mark("inbox:rendered");
  p.measure("inbox open", "inbox:rendered"); // time since that mark
  return users;
}

// In a component: p.vital("lcp")?.rating  // "good" | "needs-improvement" | "poor" (reactive)
```

## Sık yapılan hatalar

- `vital("inp")`'den yüklemede sayı beklemek: INP kullanıcı etkileşime girdikten sonra vardır.
- `measure`'a önekli tam ad (`"m:start"`) vermek: önek senin için eklenir.
- Var olmayan bir işaretle `measure()` yapınca `0` kaydedileceğini unutmak.
